# GLB verdichten (für die 3D-Nahansicht, tools/nah3d_export.py): Normalen als 8-Bit-Ganzzahlen (KHR_mesh_quantization),
# Texturkoordinaten und Skelett-Gewichte als normierte Ganzzahlen (16 bzw. 8 Bit), Drehungen der Bewegungen
# als 16 Bit. Lagen (POSITION) bleiben Gleitkomma,
# damit Hüllkugeln und Bindematrizen unverändert stimmen. Spart gut 40 % der Gitterdaten; three.js liest das ohne Zusatz.
# Aufruf: python3 -I tools/glb_verdichten.py <ein.glb> <aus.glb>
import json, struct, sys
import numpy as np

FLOAT, BYTE, UBYTE, SHORT, USHORT = 5126, 5120, 5121, 5122, 5123
NP = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
KOMP = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}

def lesen(pfad):
    b = open(pfad, 'rb').read()
    assert b[:4] == b'glTF'
    n = struct.unpack('<I', b[12:16])[0]
    j = json.loads(b[20:20 + n])
    off = 20 + n
    bn = struct.unpack('<I', b[off:off + 4])[0]
    return j, b[off + 8:off + 8 + bn]

def accessor_daten(j, bin_, i):
    a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]
    k = KOMP[a['type']]; dt = np.dtype(NP[a['componentType']])
    start = v.get('byteOffset', 0) + a.get('byteOffset', 0)
    stride = v.get('byteStride', 0) or k * dt.itemsize
    roh = np.frombuffer(bin_, dtype=np.uint8, count=stride * (a['count'] - 1) + k * dt.itemsize, offset=start)
    zeilen = np.lib.stride_tricks.as_strided(roh, shape=(a['count'], k * dt.itemsize), strides=(stride, 1))
    return np.ascontiguousarray(zeilen).view(dt).reshape(a['count'], k)

def verdichten(ein, aus):
    j, bin_ = lesen(ein)
    neu = []  # (Accessor-Index, Bytes, Stride oder None, target)
    for m in j.get('meshes', []):
        for p in m['primitives']:
            at = p['attributes']
            for name, i in list(at.items()):
                a = j['accessors'][i]
                if a['componentType'] != FLOAT: continue
                d = accessor_daten(j, bin_, i)
                if name == 'NORMAL':
                    q = np.clip(np.round(d * 127), -127, 127).astype(np.int8)
                    q4 = np.zeros((len(q), 4), np.int8); q4[:, :3] = q
                    neu.append((i, q4.tobytes(), 4, BYTE, True, None, None))
                elif name.startswith('TEXCOORD') and d.min() >= 0 and d.max() <= 1:
                    q = np.round(d * 65535).astype(np.uint16)
                    neu.append((i, q.tobytes(), None, USHORT, True, None, None))
                elif name.startswith('WEIGHTS'):
                    # auf 255 runden, Summe je Punkt genau 255 halten (größtes Gewicht nimmt den Rest)
                    q = np.floor(d * 255 + 0.5).astype(np.int32)
                    rest = 255 - q.sum(axis=1)
                    hi = d.argmax(axis=1)
                    q[np.arange(len(q)), hi] += rest
                    q = np.clip(q, 0, 255).astype(np.uint8)
                    neu.append((i, q.tobytes(), None, UBYTE, True, None, None))
    # Bewegungen: Drehungen (Quaternionen) als normierte 16-Bit-Ganzzahlen, im Grundstandard erlaubt
    fertig = set()
    for an in j.get('animations', []):
        for c in an['channels']:
            if c['target'].get('path') != 'rotation': continue
            i = an['samplers'][c['sampler']]['output']
            if i in fertig or j['accessors'][i]['componentType'] != FLOAT: continue
            fertig.add(i)
            d = accessor_daten(j, bin_, i)
            q = np.clip(np.round(d * 32767), -32767, 32767).astype(np.int16)
            neu.append((i, q.tobytes(), None, SHORT, True, None, None))
    # Neue Bufferviews anhängen, Accessors umstellen
    for i, daten, stride, ct, norm, _, _ in neu:
        a = j['accessors'][i]
        bv = {'buffer': 0, 'byteLength': len(daten), '_daten': daten}
        if any(i in p['attributes'].values() for m in j.get('meshes', []) for p in m['primitives']): bv['target'] = 34962
        if stride: bv['byteStride'] = stride
        j['bufferViews'].append(bv)
        a['bufferView'] = len(j['bufferViews']) - 1
        a.pop('byteOffset', None)
        a['componentType'] = ct; a['normalized'] = norm
        a.pop('min', None); a.pop('max', None)
    # Puffer neu zusammensetzen: nur noch benutzte Bufferviews, je auf 4 Byte ausgerichtet
    benutzt = set(a['bufferView'] for a in j['accessors'] if 'bufferView' in a)
    benutzt |= set(im['bufferView'] for im in j.get('images', []) if 'bufferView' in im)
    # Dünn besetzte Accessors (Blender schreibt so die Morph-Ziele): Indizes und Werte liegen in eigenen Bufferviews
    for a in j['accessors']:
        if 'sparse' in a: benutzt |= {a['sparse']['indices']['bufferView'], a['sparse']['values']['bufferView']}
    alt = j['bufferViews']; karte = {}; teile = []; pos = 0; views = []
    for k, v in enumerate(alt):
        if k not in benutzt: continue
        daten = v.pop('_daten', None)
        if daten is None:
            o = v.get('byteOffset', 0); daten = bin_[o:o + v['byteLength']]
        pad = (-pos) % 4
        if pad: teile.append(b'\0' * pad); pos += pad
        v['byteOffset'] = pos; v['byteLength'] = len(daten)
        teile.append(daten); pos += len(daten)
        karte[k] = len(views); views.append(v)
    j['bufferViews'] = views
    for a in j['accessors']:
        if 'bufferView' in a: a['bufferView'] = karte[a['bufferView']]
        if 'sparse' in a:
            for t in ('indices', 'values'): a['sparse'][t]['bufferView'] = karte[a['sparse'][t]['bufferView']]
    for im in j.get('images', []):
        if 'bufferView' in im: im['bufferView'] = karte[im['bufferView']]
    neu_bin = b''.join(teile); neu_bin += b'\0' * ((-len(neu_bin)) % 4)
    j['buffers'] = [{'byteLength': len(neu_bin)}]
    for e in ('extensionsUsed', 'extensionsRequired'):
        s = set(j.get(e, [])); s.add('KHR_mesh_quantization'); j[e] = sorted(s)
    js = json.dumps(j, separators=(',', ':')).encode()
    js += b' ' * ((-len(js)) % 4)
    gesamt = 12 + 8 + len(js) + 8 + len(neu_bin)
    with open(aus, 'wb') as f:
        f.write(b'glTF' + struct.pack('<II', 2, gesamt))
        f.write(struct.pack('<I', len(js)) + b'JSON' + js)
        f.write(struct.pack('<I', len(neu_bin)) + b'BIN\0' + neu_bin)
    return gesamt

if __name__ == '__main__':
    n = verdichten(sys.argv[1], sys.argv[2])
    print('verdichtet', sys.argv[2], n)
