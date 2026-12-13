$ErrorActionPreference = "Stop"

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$rootDir = Split-Path -Parent $scriptDir
$icoPath = Join-Path $scriptDir "matlap.ico"
$resObj = Join-Path $scriptDir "resource.o"
$outExe = Join-Path $rootDir "MatLap.exe"

# 1. Generate MatLap icon (64x64 PNG inside ICO)
Add-Type -AssemblyName System.Drawing
$bmp = New-Object System.Drawing.Bitmap 64, 64
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
$g.Clear([System.Drawing.Color]::Transparent)

# Rounded blue background
$path = New-Object System.Drawing.Drawing2D.GraphicsPath
$r = 16
$path.AddArc(2, 2, $r, $r, 180, 90)
$path.AddArc(62 - $r, 2, $r, $r, 270, 90)
$path.AddArc(62 - $r, 62 - $r, $r, $r, 0, 90)
$path.AddArc(2, 62 - $r, $r, $r, 90, 90)
$path.CloseFigure()

$brush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
    (New-Object System.Drawing.Point 0, 0),
    (New-Object System.Drawing.Point 64, 64),
    [System.Drawing.Color]::FromArgb(255, 37, 99, 235),
    [System.Drawing.Color]::FromArgb(255, 29, 78, 216)
)
$g.FillPath($brush, $path)

# White Sigma symbol
$font = New-Object System.Drawing.Font("Cambria Math", 36, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
$sf = New-Object System.Drawing.StringFormat
$sf.Alignment = [System.Drawing.StringAlignment]::Center
$sf.LineAlignment = [System.Drawing.StringAlignment]::Center
$g.DrawString([char]0x2211, $font, [System.Drawing.Brushes]::White, (New-Object System.Drawing.RectangleF 0, 2, 64, 62), $sf)
$g.Dispose()

$ms = New-Object System.IO.MemoryStream
$bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
$pngBytes = $ms.ToArray()
$bmp.Dispose()
$ms.Dispose()

# Write standard ICO header + PNG payload
$fs = [System.IO.File]::Create($icoPath)
$bw = New-Object System.IO.BinaryWriter($fs)
$bw.Write([UInt16]0)   # Reserved
$bw.Write([UInt16]1)   # Type = ICO
$bw.Write([UInt16]1)   # Count = 1
$bw.Write([Byte]64)    # Width
$bw.Write([Byte]64)    # Height
$bw.Write([Byte]0)     # Color count
$bw.Write([Byte]0)     # Reserved
$bw.Write([UInt16]1)   # Planes
$bw.Write([UInt16]32)  # Bit count
$bw.Write([UInt32]$pngBytes.Length)
$bw.Write([UInt32]22)  # Offset = 6 + 16
$bw.Write($pngBytes)
$bw.Close()
$fs.Close()

Write-Host "Icon generated: $icoPath"

# 2. Compile Win32 resources
& windres (Join-Path $scriptDir "resource.rc") -O coff -o $resObj
if ($LASTEXITCODE -ne 0) { throw "windres failed" }

# 3. Compile native MatLap.exe
& g++ -O2 -std=c++17 -mwindows -municode -static-libgcc -static-libstdc++ `
    (Join-Path $scriptDir "main.cpp") $resObj `
    -o $outExe `
    -lole32 -lshell32 -luuid -ldwmapi -ladvapi32 -lcomdlg32
if ($LASTEXITCODE -ne 0) { throw "g++ failed" }

Write-Host "Built successfully: $outExe"
Get-Item $outExe | Select-Object FullName, Length
