; Retire l'ancienne version (installateur d'avant GitHub) pour ne pas avoir l'application en double.
; Les lineups sont dans %APPDATA%\lineup-overlay et ne sont pas touchées.
!macro customInit
  ReadRegStr $0 HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\LineupOverlay" "UninstallString"
  ${If} $0 != ""
    ExecWait '"$LOCALAPPDATA\Programs\Lineup Overlay\Uninstall.exe" /S _?=$LOCALAPPDATA\Programs\Lineup Overlay'
    Delete "$LOCALAPPDATA\Programs\Lineup Overlay\Uninstall.exe"
    RMDir "$LOCALAPPDATA\Programs\Lineup Overlay"
  ${EndIf}
!macroend
