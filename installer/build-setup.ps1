$ErrorActionPreference = "Stop"

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$rootDir = Split-Path -Parent $scriptDir
$resObj = Join-Path $scriptDir "setup_res.o"
$outExe = Join-Path $rootDir "MatLap-Setup-1.0.0.exe"

& windres (Join-Path $scriptDir "setup.rc") -O coff -o $resObj
if ($LASTEXITCODE -ne 0) { throw "windres failed" }

& g++ -O2 -std=c++17 -mwindows -municode -static-libgcc -static-libstdc++ `
    (Join-Path $scriptDir "setup.cpp") $resObj `
    -o $outExe `
    -lshell32
if ($LASTEXITCODE -ne 0) { throw "g++ failed" }

Remove-Item $resObj -Force -ErrorAction SilentlyContinue
Write-Host "Built installer: $outExe"
Get-Item $outExe | Select-Object FullName, Length
