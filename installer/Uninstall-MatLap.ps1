$ErrorActionPreference = "SilentlyContinue"

$installDir = Join-Path $env:LOCALAPPDATA "MatLap\App"

Get-Process -Name "MatLap" | Stop-Process -Force
Start-Sleep -Milliseconds 400

# Remove shortcuts
Remove-Item (Join-Path ([Environment]::GetFolderPath("Desktop")) "MatLap.lnk") -Force
Remove-Item (Join-Path $env:APPDATA "Microsoft\Windows\Start Menu\Programs\MatLap.lnk") -Force

# Remove Registry entries
Remove-Item "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\MatLap" -Recurse -Force
Remove-Item "HKCU:\Software\Classes\.matlap" -Recurse -Force
Remove-Item "HKCU:\Software\Classes\MatLap.Document" -Recurse -Force

# Remove installed app folder (keeps user's Documents\MatLap notebooks safe!)
if (Test-Path $installDir) {
    Remove-Item $installDir -Recurse -Force
}

Add-Type -AssemblyName System.Windows.Forms
[System.Windows.Forms.MessageBox]::Show(
    "A MatLap sikeresen eltávolítva!`nA füzeteid a Dokumentumok\MatLap mappában érintetlenek maradtak.",
    "MatLap eltávolítása",
    [System.Windows.Forms.MessageBoxButtons]::OK,
    [System.Windows.Forms.MessageBoxIcon]::Information
) | Out-Null
