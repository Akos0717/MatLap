$ErrorActionPreference = "Stop"

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$sourceDir = Split-Path -Parent $scriptDir
$installDir = Join-Path $env:LOCALAPPDATA "MatLap\App"

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "       MatLap Telepítő (Windows)" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Telepítési mappa: $installDir"

# Close running MatLap.exe if open
Get-Process -Name "MatLap" -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
Start-Sleep -Milliseconds 400

# Create target folders
New-Item -ItemType Directory -Path $installDir -Force | Out-Null
New-Item -ItemType Directory -Path (Join-Path $installDir "js") -Force | Out-Null
New-Item -ItemType Directory -Path (Join-Path $installDir "installer") -Force | Out-Null

# Copy application files
$rootFiles = @("MatLap.exe", "index.html", "styles.css", "version.json")
foreach ($f in $rootFiles) {
    $src = Join-Path $sourceDir $f
    if (Test-Path $src) {
        Copy-Item $src (Join-Path $installDir $f) -Force
    }
}

Copy-Item (Join-Path $sourceDir "js\*.js") (Join-Path $installDir "js\") -Force
Copy-Item (Join-Path $scriptDir "updater.ps1") (Join-Path $installDir "installer\updater.ps1") -Force
Copy-Item (Join-Path $scriptDir "Uninstall-MatLap.ps1") (Join-Path $installDir "installer\Uninstall-MatLap.ps1") -Force

$exePath = Join-Path $installDir "MatLap.exe"

# Read version
$ver = "1.0.0"
$verFile = Join-Path $installDir "version.json"
if (Test-Path $verFile) {
    try { $ver = (Get-Content $verFile -Raw | ConvertFrom-Json).version } catch {}
}

# Create Desktop & Start Menu shortcuts
$wsh = New-Object -ComObject WScript.Shell
$desktopLink = Join-Path ([Environment]::GetFolderPath("Desktop")) "MatLap.lnk"
$startMenuDir = Join-Path $env:APPDATA "Microsoft\Windows\Start Menu\Programs"
$startLink = Join-Path $startMenuDir "MatLap.lnk"

foreach ($lnkPath in @($desktopLink, $startLink)) {
    $sc = $wsh.CreateShortcut($lnkPath)
    $sc.TargetPath = $exePath
    $sc.WorkingDirectory = $installDir
    $sc.IconLocation = "$exePath,0"
    $sc.Description = "MatLap — Billentyűzet-központú matematikai jegyzetelő"
    $sc.Save()
}

# Register .matlap file association for installed exe
& $exePath --register

# Register in Windows "Telepített alkalmazások" (Apps & Features / Uninstall)
$uninstKey = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\MatLap"
New-Item -Path $uninstKey -Force | Out-Null
Set-ItemProperty -Path $uninstKey -Name "DisplayName" -Value "MatLap"
Set-ItemProperty -Path $uninstKey -Name "DisplayVersion" -Value $ver
Set-ItemProperty -Path $uninstKey -Name "Publisher" -Value "MatLap"
Set-ItemProperty -Path $uninstKey -Name "DisplayIcon" -Value "$exePath,0"
Set-ItemProperty -Path $uninstKey -Name "InstallLocation" -Value $installDir
Set-ItemProperty -Path $uninstKey -Name "UninstallString" -Value "powershell.exe -NoProfile -ExecutionPolicy Bypass -File `"$installDir\installer\Uninstall-MatLap.ps1`""
Set-ItemProperty -Path $uninstKey -Name "NoModify" -Value 1 -Type DWord
Set-ItemProperty -Path $uninstKey -Name "NoRepair" -Value 1 -Type DWord

Write-Host ""
Write-Host "Sikeres telepítés! (MatLap v$ver)" -ForegroundColor Green
Write-Host "- Asztal és Start Menü parancsikon létrehozva"
Write-Host "- .matlap fájltársítás beállítva"
Write-Host "- Windows Programok eltávolítása bejegyzés hozzáadva"
Write-Host ""

Start-Process $exePath
