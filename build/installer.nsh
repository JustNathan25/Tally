; Tally — Warm Sage & Stone NSIS Installer & Uninstaller Customizations

!macro customHeader
  ; Warm Stone background (#F8FAF6) on Modern UI 2 welcome & finish pages
  !ifdef MUI_BGCOLOR
    !undef MUI_BGCOLOR
  !endif
  !define MUI_BGCOLOR "F8FAF6"

  !ifdef MUI_TEXTCOLOR
    !undef MUI_TEXTCOLOR
  !endif
  !define MUI_TEXTCOLOR "191C1A"

  ; Calm, practical installer copy matching Tally's voice
  !ifdef MUI_WELCOMEPAGE_TITLE
    !undef MUI_WELCOMEPAGE_TITLE
  !endif
  !define MUI_WELCOMEPAGE_TITLE "Welcome to Tally"

  !ifdef MUI_WELCOMEPAGE_TEXT
    !undef MUI_WELCOMEPAGE_TEXT
  !endif
  !define MUI_WELCOMEPAGE_TEXT "Tally is a calm, local-first personal task tracker combining a month calendar with structured task tables.$\r$\n$\r$\nYour tasks stay private on your PC in Local mode.$\r$\n$\r$\nClick Next to choose your installation folder."

  !ifdef MUI_DIRECTORYPAGE_TEXT_TOP
    !undef MUI_DIRECTORYPAGE_TEXT_TOP
  !endif
  !define MUI_DIRECTORYPAGE_TEXT_TOP "Choose where you would like to install Tally on your computer."

  !ifdef MUI_FINISHPAGE_TITLE
    !undef MUI_FINISHPAGE_TITLE
  !endif
  !define MUI_FINISHPAGE_TITLE "Tally is ready"

  !ifdef MUI_FINISHPAGE_TEXT
    !undef MUI_FINISHPAGE_TEXT
  !endif
  !define MUI_FINISHPAGE_TEXT "Tally has been installed on your computer. Click Finish to open your personal task workspace."

  !ifdef MUI_FINISHPAGE_RUN_TEXT
    !undef MUI_FINISHPAGE_RUN_TEXT
  !endif
  !define MUI_FINISHPAGE_RUN_TEXT "Launch Tally now"

  ; Respectful uninstaller copy
  !ifdef MUI_UNWELCOMEPAGE_TITLE
    !undef MUI_UNWELCOMEPAGE_TITLE
  !endif
  !define MUI_UNWELCOMEPAGE_TITLE "Uninstall Tally"

  !ifdef MUI_UNWELCOMEPAGE_TEXT
    !undef MUI_UNWELCOMEPAGE_TEXT
  !endif
  !define MUI_UNWELCOMEPAGE_TEXT "This assistant will remove Tally from your computer.$\r$\n$\r$\nYou will be asked whether to keep or remove your locally saved tasks."

  !ifdef MUI_UNFINISHPAGE_TITLE
    !undef MUI_UNFINISHPAGE_TITLE
  !endif
  !define MUI_UNFINISHPAGE_TITLE "Tally has been removed"

  !ifdef MUI_UNFINISHPAGE_TEXT
    !undef MUI_UNFINISHPAGE_TEXT
  !endif
  !define MUI_UNFINISHPAGE_TEXT "Tally has been uninstalled from your computer. Thank you for trying Tally."
!macroend

!macro customUnInstall
  ; Only prompt during interactive uninstall (skip during silent updates)
  IfSilent skipDataPrompt
    IfFileExists "$APPDATA\tally\tally-data.json" 0 skipDataPrompt
      MessageBox MB_YESNO|MB_ICONQUESTION "Would you like to also remove your local Tally tasks and theme preferences?$\r$\n$\r$\nChoose No to keep your data for a future reinstall." /SD IDNO IDYES removeUserData IDNO skipDataPrompt
      removeUserData:
        RMDir /r "$APPDATA\tally"
  skipDataPrompt:
!macroend
