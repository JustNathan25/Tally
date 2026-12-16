; Tally — Warm Sage & Stone NSIS Installer & Uninstaller Customizations
; Includes Existing Installation Detection with Update / Repair / Uninstall UI

!include "nsDialogs.nsh"
!include "LogicLib.nsh"
!include "WordFunc.nsh"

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
  !define MUI_WELCOMEPAGE_TEXT "Tally is a calm, local-first personal task tracker combining a month calendar with structured task tables.$\r$\n$\r$\nYour tasks stay private on your PC in Local mode.$\r$\n$\r$\nClick Next to continue."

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

!ifndef BUILD_UNINSTALLER
  Var ExistingDialog
  Var ExistingVersion
  Var ExistingUninstallStr
  Var VersionCmpResult
  Var RadioPrimary
  Var RadioSecondary
  Var RadioUninstall
  Var ActionMode

  !macro customWelcomePage
    !insertmacro MUI_PAGE_WELCOME
    Page custom ExistingInstallPageCreate ExistingInstallPageLeave

    Function DetectExistingTally
      StrCpy $ExistingVersion ""
      StrCpy $ExistingUninstallStr ""

      ; Check per-user uninstall registry first
      ReadRegStr $ExistingVersion HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${UNINSTALL_APP_KEY}" "DisplayVersion"
      ReadRegStr $ExistingUninstallStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${UNINSTALL_APP_KEY}" "UninstallString"

      ; Fallback to per-machine registry
      ${If} $ExistingVersion == ""
        ReadRegStr $ExistingVersion HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\${UNINSTALL_APP_KEY}" "DisplayVersion"
        ReadRegStr $ExistingUninstallStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\${UNINSTALL_APP_KEY}" "UninstallString"
      ${EndIf}
    FunctionEnd

    Function ExistingInstallPageCreate
      ; Skip maintenance page during silent auto-updates
      IfSilent skipMaintenance

      Call DetectExistingTally
      ${If} $ExistingVersion == ""
        skipMaintenance:
        Abort
      ${EndIf}

      ; Compare installed version vs this installer's version:
      ; 0 = equal, 1 = ExistingVersion > VERSION (older installer), 2 = ExistingVersion < VERSION (update available)
      ${VersionCompare} "$ExistingVersion" "${VERSION}" $VersionCmpResult

      ${If} $VersionCmpResult == 2
        !insertmacro MUI_HEADER_TEXT "Tally is already installed" "Update Tally from v$ExistingVersion to v${VERSION}, or repair your installation."
      ${ElseIf} $VersionCmpResult == 0
        !insertmacro MUI_HEADER_TEXT "Tally is already installed" "Tally v$ExistingVersion is already installed on this computer."
      ${Else}
        !insertmacro MUI_HEADER_TEXT "Tally is already installed" "A newer version (v$ExistingVersion) is currently installed on this computer."
      ${EndIf}

      nsDialogs::Create 1018
      Pop $ExistingDialog
      ${If} $ExistingDialog == error
        Abort
      ${EndIf}

      SetCtlColors $ExistingDialog 0x191C1A 0xF8FAF6

      ; Intro summary
      ${If} $VersionCmpResult == 2
        ${NSD_CreateLabel} 0 4u 100% 24u "Tally v$ExistingVersion is already installed on your PC. Choose how you would like to proceed (your local tasks and theme settings will be kept):"
      ${ElseIf} $VersionCmpResult == 0
        ${NSD_CreateLabel} 0 4u 100% 24u "Tally v$ExistingVersion is already installed on your PC. Choose Repair if files are missing or the app is not starting properly:"
      ${Else}
        ${NSD_CreateLabel} 0 4u 100% 24u "Tally v$ExistingVersion is currently installed, which is newer than this installer (v${VERSION}). Choose an option below:"
      ${EndIf}
      Pop $0
      SetCtlColors $0 0x404944 0xF8FAF6

      ; Option 1: Update (if newer) OR Repair (if same version)
      ${If} $VersionCmpResult == 2
        ${NSD_CreateRadioButton} 8u 34u 95% 14u "Update Tally to v${VERSION} (Recommended)"
        Pop $RadioPrimary
        SetCtlColors $RadioPrimary 0x10533F 0xF8FAF6
        ${NSD_CreateLabel} 22u 49u 90% 16u "Upgrades Tally cleanly to v${VERSION} while preserving all local tasks and settings."
        Pop $0
        SetCtlColors $0 0x404944 0xF8FAF6

        ${NSD_CreateRadioButton} 8u 70u 95% 14u "Repair Tally installation"
        Pop $RadioSecondary
        SetCtlColors $RadioSecondary 0x191C1A 0xF8FAF6
        ${NSD_CreateLabel} 22u 85u 90% 16u "Reinstalls all application files and shortcuts if Tally is broken or corrupted."
        Pop $0
        SetCtlColors $0 0x404944 0xF8FAF6
      ${Else}
        ${NSD_CreateRadioButton} 8u 34u 95% 14u "Repair Tally installation (Recommended)"
        Pop $RadioPrimary
        SetCtlColors $RadioPrimary 0x10533F 0xF8FAF6
        ${NSD_CreateLabel} 22u 49u 90% 16u "Reinstalls all application files and shortcuts without deleting your local tasks."
        Pop $0
        SetCtlColors $0 0x404944 0xF8FAF6

        ${NSD_CreateRadioButton} 8u 70u 95% 14u "Reinstall Tally v${VERSION}"
        Pop $RadioSecondary
        SetCtlColors $RadioSecondary 0x191C1A 0xF8FAF6
        ${NSD_CreateLabel} 22u 85u 90% 16u "Overwrites the current installation with v${VERSION} while keeping your tasks."
        Pop $0
        SetCtlColors $0 0x404944 0xF8FAF6
      ${EndIf}

      ; Option 3: Uninstall
      ${NSD_CreateRadioButton} 8u 106u 95% 14u "Uninstall Tally"
      Pop $RadioUninstall
      SetCtlColors $RadioUninstall 0x994703 0xF8FAF6
      ${NSD_CreateLabel} 22u 121u 90% 16u "Opens the Tally uninstaller to remove the app from your computer."
      Pop $0
      SetCtlColors $0 0x404944 0xF8FAF6

      ; Select recommended option by default
      ${NSD_Check} $RadioPrimary
      StrCpy $ActionMode "primary"

      nsDialogs::Show
    FunctionEnd

    Function ExistingInstallPageLeave
      ${NSD_GetState} $RadioUninstall $0
      ${If} $0 == ${BST_CHECKED}
        StrCpy $ActionMode "uninstall"
        ${If} $ExistingUninstallStr != ""
          Exec $ExistingUninstallStr
          Quit
        ${Else}
          MessageBox MB_OK|MB_ICONINFORMATION "Could not locate the Tally uninstaller. You can uninstall Tally from Windows Settings > Installed apps."
          Abort
        ${EndIf}
      ${EndIf}

      ${NSD_GetState} $RadioSecondary $0
      ${If} $0 == ${BST_CHECKED}
        StrCpy $ActionMode "secondary"
      ${Else}
        StrCpy $ActionMode "primary"
      ${EndIf}
    FunctionEnd
  !macroend
!endif

!macro customUnInstall
  ; Only prompt during interactive uninstall (skip during silent updates)
  IfSilent skipDataPrompt
    IfFileExists "$APPDATA\tally\tally-data.json" 0 skipDataPrompt
      MessageBox MB_YESNO|MB_ICONQUESTION "Would you like to also remove your local Tally tasks and theme preferences?$\r$\n$\r$\nChoose No to keep your data for a future reinstall." /SD IDNO IDYES removeUserData IDNO skipDataPrompt
      removeUserData:
        RMDir /r "$APPDATA\tally"
  skipDataPrompt:
!macroend
