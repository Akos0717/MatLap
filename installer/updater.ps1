param(
    [Parameter(Mandatory=$true)][ValidateSet("check", "install")][string]$Action,
    [Parameter(Mandatory=$true)][string]$AppDir,
    [int]$WaitPid = 0
)

$ErrorActionPreference = "Stop"
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
$OutputEncoding = [System.Text.UTF8Encoding]::new($false)

$repoRaw = "https://raw.githubusercontent.com/Akos0717/MatLap/main"
$zipUrl  = "https://github.com/Akos0717/MatLap/archive/refs/heads/main.zip"

function Get-LocalVersion($dir) {
    $vf = Join-Path $dir "version.json"
    if (Test-Path $vf) {
        try { return (Get-Content $vf -Raw -Encoding UTF8 | ConvertFrom-Json).version } catch {}
    }
    return "1.0.0"
}

function Compare-SemVer($a, $b) {
    $pa = ($a -split '\.') | ForEach-Object { [int]($_ -replace '[^0-9]', '') }
    $pb = ($b -split '\.') | ForEach-Object { [int]($_ -replace '[^0-9]', '') }
    for ($i = 0; $i -lt 3; $i++) {
        $va = if ($i -lt $pa.Count) { $pa[$i] } else { 0 }
        $vb = if ($i -lt $pb.Count) { $pb[$i] } else { 0 }
        if ($va -lt $vb) { return -1 }
        if ($va -gt $vb) { return 1 }
    }
    return 0
}

if ($Action -eq "check") {
    try {
        $localVer = Get-LocalVersion $AppDir
        $wc = New-Object System.Net.WebClient
        $wc.Encoding = [System.Text.Encoding]::UTF8
        $jsonText = $wc.DownloadString("$repoRaw/version.json")
        $remote = $jsonText | ConvertFrom-Json
        $remoteVer = [string]$remote.version
        $notes = ([string]$remote.notes) -replace "`r?`n", " "
        if ((Compare-SemVer $localVer $remoteVer) -lt 0) {
            Write-Output "UPDATE:$remoteVer|$localVer|$notes"
        } else {
            Write-Output "UP_TO_DATE:$localVer"
        }
    } catch {
        Write-Output ("ERR:" + $_.Exception.Message)
    }
    exit 0
}

if ($Action -eq "install") {
    try {
        # Wait for running MatLap.exe to close
        if ($WaitPid -gt 0) {
            for ($i = 0; $i -lt 30; $i++) {
                if (-not (Get-Process -Id $WaitPid -ErrorAction SilentlyContinue)) { break }
                Start-Sleep -Milliseconds 250
            }
        }
        Get-Process -Name "MatLap" -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
        Start-Sleep -Milliseconds 350

        $tmpDir = Join-Path $env:TEMP ("matlap_update_" + [guid]::NewGuid().ToString("N"))
        $zipFile = Join-Path $tmpDir "main.zip"
        New-Item -ItemType Directory -Path $tmpDir -Force | Out-Null

        Invoke-WebRequest -Uri $zipUrl -OutFile $zipFile -UseBasicParsing -TimeoutSec 60
        Expand-Archive -Path $zipFile -DestinationPath $tmpDir -Force

        $extracted = Get-ChildItem -Path $tmpDir -Directory | Select-Object -First 1
        if (-not $extracted) { throw "Üres frissítési csomag." }
        $src = $extracted.FullName

        # Update core app files cleanly (with retry in case MatLap.exe handle is still releasing)
        foreach ($f in @("MatLap.exe", "index.html", "styles.css", "version.json")) {
            $p = Join-Path $src $f
            if (Test-Path $p) {
                $dst = Join-Path $AppDir $f
                for ($try = 0; $try -lt 10; $try++) {
                    try {
                        Copy-Item $p $dst -Force
                        break
                    } catch {
                        if ($try -eq 9) { throw }
                        Start-Sleep -Milliseconds 300
                    }
                }
            }
        }
        if (Test-Path (Join-Path $src "js")) {
            New-Item -ItemType Directory -Path (Join-Path $AppDir "js") -Force | Out-Null
            Copy-Item (Join-Path $src "js\*.js") (Join-Path $AppDir "js\") -Force
        }
        if (Test-Path (Join-Path $src "installer\updater.ps1")) {
            New-Item -ItemType Directory -Path (Join-Path $AppDir "installer") -Force | Out-Null
            Copy-Item (Join-Path $src "installer\updater.ps1") (Join-Path $AppDir "installer\updater.ps1") -Force
        }

        # Update DisplayVersion in Windows Uninstall registry entry if present
        $uninstKey = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\MatLap"
        if (Test-Path $uninstKey) {
            $newVer = Get-LocalVersion $AppDir
            Set-ItemProperty -Path $uninstKey -Name "DisplayVersion" -Value $newVer -ErrorAction SilentlyContinue
        }

        Remove-Item $tmpDir -Recurse -Force -ErrorAction SilentlyContinue

        # Relaunch updated MatLap.exe!
        Start-Process (Join-Path $AppDir "MatLap.exe")
    } catch {
        Add-Type -AssemblyName System.Windows.Forms
        [System.Windows.Forms.MessageBox]::Show(
            "Frissítési hiba: " + $_.Exception.Message,
            "MatLap Frissítő",
            [System.Windows.Forms.MessageBoxButtons]::OK,
            [System.Windows.Forms.MessageBoxIcon]::Error
        ) | Out-Null
    }
    exit 0
}
