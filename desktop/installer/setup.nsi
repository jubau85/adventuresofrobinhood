; Windows-Installer für Occidens – Europe 1194 (NSIS, auch unter Linux übersetzbar: makensis, siehe build-setup.mjs).
; Installiert für den angemeldeten Benutzer (ohne Administratorrechte) nach %LOCALAPPDATA%\Programs\Occidens Europe 1194,
; legt Verknüpfungen im Startmenü und auf dem Desktop an und trägt sich unter „Apps“ zum Deinstallieren ein.
; Spielstände (%APPDATA%\Occidens Europe 1194\saves) bleiben beim Deinstallieren erhalten.
; Früher hieß das Spiel „A Knight's Tale“: Eine solche Installation (Programmordner, Verknüpfungen, Eintrag unter „Apps“)
; räumt das Setup ab; die alten Spielstände übernimmt das Spiel beim ersten Start (desktop/main.js).
Unicode true
!include "MUI2.nsh"

!ifndef VERSION
  !define VERSION "0.0.0"
!endif
!ifndef SRC
  !define SRC "..\release\win-unpacked"
!endif
!ifndef OUT
  !define OUT "..\release\Occidens Europe 1194 Setup ${VERSION}.exe"
!endif
; Die England-Ausgabe (build-setup.mjs --england) setzt NAME, EXE und UNKEY selbst und OHNE_ALT: Sie steht neben der
; vollen Fassung und räumt keine alte Installation ab
!ifndef NAME
  !define NAME "Occidens Europe 1194"
!endif
!ifndef EXE
  !define EXE "Occidens Europe 1194.exe"
!endif
!ifndef UNKEY
  !define UNKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\OccidensEurope1194"
!endif
!define ALTNAME "A Knight's Tale"
!define ALTKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\AKnightsTale"

Name "${NAME}"
OutFile "${OUT}"
InstallDir "$LOCALAPPDATA\Programs\${NAME}"
InstallDirRegKey HKCU "${UNKEY}" "InstallLocation"
RequestExecutionLevel user
SetCompressor /SOLID lzma
SetCompressorDictSize 64
BrandingText "${NAME} ${VERSION}"
VIProductVersion "${VERSION}.0"
VIAddVersionKey /LANG=1031 "ProductName" "${NAME}"
VIAddVersionKey /LANG=1031 "FileDescription" "${NAME} – Installation"
VIAddVersionKey /LANG=1031 "FileVersion" "${VERSION}"
VIAddVersionKey /LANG=1031 "ProductVersion" "${VERSION}"
VIAddVersionKey /LANG=1031 "LegalCopyright" "${NAME}"

!define MUI_ICON "..\build\icon.ico"
!define MUI_UNICON "..\build\icon.ico"
!define MUI_ABORTWARNING
!define MUI_FINISHPAGE_RUN "$INSTDIR\${EXE}"
!define MUI_FINISHPAGE_RUN_TEXT "$(TXT_STARTEN)"
; Sprache des Setups und des Spiels (W41, W43): Beim Start fragt das Setup nach Deutsch, Polski oder English, vorgewählt ist die
; Sprache von Windows (bei einer Aktualisierung die zuletzt gewählte). Das Spiel liest die Wahl aus sprache.txt.
!define MUI_LANGDLL_ALLLANGUAGES
!define MUI_LANGDLL_REGISTRY_ROOT "HKCU"
!define MUI_LANGDLL_REGISTRY_KEY "${UNKEY}"
!define MUI_LANGDLL_REGISTRY_VALUENAME "InstallerLanguage"
!define MUI_LANGDLL_WINDOWTITLE "${NAME}"
!define MUI_LANGDLL_INFO "Sprache / Język / Language:"

!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "German"
!insertmacro MUI_LANGUAGE "Polish"
!insertmacro MUI_LANGUAGE "English"
!insertmacro MUI_RESERVEFILE_LANGDLL

LangString TXT_STARTEN ${LANG_GERMAN} "${NAME} jetzt starten"
LangString TXT_STARTEN ${LANG_POLISH} "Uruchom teraz ${NAME}"
LangString TXT_STARTEN ${LANG_ENGLISH} "Start ${NAME} now"
LangString TXT_DEINST ${LANG_GERMAN} "${NAME} deinstallieren"
LangString TXT_DEINST ${LANG_POLISH} "Odinstaluj ${NAME}"
LangString TXT_DEINST ${LANG_ENGLISH} "Uninstall ${NAME}"

Function .onInit
  !insertmacro MUI_LANGDLL_DISPLAY
FunctionEnd
Function un.onInit
  !insertmacro MUI_UNGETLANGUAGE
FunctionEnd

Section "Spiel" SecMain
  SetShellVarContext current
  ; Ein laufendes Spiel würde das Überschreiben verhindern
  nsExec::Exec 'taskkill /IM "${EXE}" /F'
!ifndef OHNE_ALT
  nsExec::Exec 'taskkill /IM "${ALTNAME}.exe" /F'
!endif
  SetOutPath "$INSTDIR"
  File /r "${SRC}\*.*"
  File "..\build\icon.ico"
  ; Die im Setup gewählte Sprache für das Spiel (desktop/main.js setupSprache)
  FileOpen $1 "$INSTDIR\sprache.txt" w
  StrCmp $LANGUAGE ${LANG_POLISH} 0 +3
  FileWrite $1 "pl"
  Goto spracheFertig
  StrCmp $LANGUAGE ${LANG_ENGLISH} 0 +3
  FileWrite $1 "en"
  Goto spracheFertig
  FileWrite $1 "de"
  spracheFertig:
  FileClose $1
  WriteUninstaller "$INSTDIR\Deinstallieren.exe"
  CreateDirectory "$SMPROGRAMS\${NAME}"
  CreateShortcut "$SMPROGRAMS\${NAME}\${NAME}.lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\icon.ico"
  Delete "$SMPROGRAMS\${NAME}\${NAME} deinstallieren.lnk"
  CreateShortcut "$SMPROGRAMS\${NAME}\$(TXT_DEINST).lnk" "$INSTDIR\Deinstallieren.exe"
  CreateShortcut "$DESKTOP\${NAME}.lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\icon.ico"
  WriteRegStr HKCU "${UNKEY}" "DisplayName" "${NAME}"
  WriteRegStr HKCU "${UNKEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${UNKEY}" "DisplayIcon" "$INSTDIR\icon.ico"
  WriteRegStr HKCU "${UNKEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${UNKEY}" "UninstallString" '"$INSTDIR\Deinstallieren.exe"'
  WriteRegStr HKCU "${UNKEY}" "Publisher" "${NAME}"
  WriteRegDWORD HKCU "${UNKEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UNKEY}" "NoRepair" 1
!ifndef OHNE_ALT
  ; Alte Installation unter dem früheren Namen abräumen (nur deren Programmordner, nie die Spielstände)
  Delete "$DESKTOP\${ALTNAME}.lnk"
  RMDir /r "$SMPROGRAMS\${ALTNAME}"
  ReadRegStr $0 HKCU "${ALTKEY}" "InstallLocation"
  StrCmp $0 "" altfertig
  StrCmp $0 "$INSTDIR" altkey
  IfFileExists "$0\${ALTNAME}.exe" 0 altkey
  RMDir /r "$0"
altkey:
  DeleteRegKey HKCU "${ALTKEY}"
altfertig:
!endif
SectionEnd

Section "Uninstall"
  SetShellVarContext current
  nsExec::Exec 'taskkill /IM "${EXE}" /F'
  Delete "$DESKTOP\${NAME}.lnk"
  RMDir /r "$SMPROGRAMS\${NAME}"
  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "${UNKEY}"
SectionEnd
