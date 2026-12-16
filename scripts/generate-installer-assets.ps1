Add-Type -AssemblyName System.Drawing

$ErrorActionPreference = 'Stop'
$buildDir = Join-Path $PSScriptRoot '..\build'
New-Item -ItemType Directory -Force -Path $buildDir | Out-Null

function New-RoundedRectPath {
    param([float]$X, [float]$Y, [float]$W, [float]$H, [float]$R)
    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    $d = $R * 2
    $path.AddArc($X, $Y, $d, $d, 180, 90)
    $path.AddArc($X + $W - $d, $Y, $d, $d, 270, 90)
    $path.AddArc($X + $W - $d, $Y + $H - $d, $d, $d, 0, 90)
    $path.AddArc($X, $Y + $H - $d, $d, $d, 90, 90)
    $path.CloseFigure()
    return $path
}

function Draw-TallyMark {
    param(
        [System.Drawing.Graphics]$G,
        [float]$X,
        [float]$Y,
        [float]$Size,
        [System.Drawing.Color]$BgColor,
        [System.Drawing.Color]$AccentColor
    )
    $radius = $Size * 0.22
    $bgPath = New-RoundedRectPath -X $X -Y $Y -W $Size -H $Size -R $radius
    $bgBrush = New-Object System.Drawing.SolidBrush($BgColor)
    $G.FillPath($bgBrush, $bgPath)

    # Subtle inner border
    $innerPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(40, 255, 255, 255), [Math]::Max(1, $Size * 0.02))
    $G.DrawPath($innerPen, $bgPath)

    # Calendar frame inside badge
    $pad = $Size * 0.22
    $cw = $Size - ($pad * 2)
    $ch = $Size - ($pad * 2)
    $cx = $X + $pad
    $cy = $Y + $pad + ($Size * 0.03)
    $cr = $Size * 0.09
    $calPath = New-RoundedRectPath -X $cx -Y $cy -W $cw -H ($ch * 0.94) -R $cr
    $whiteBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(248, 250, 246))
    $G.FillPath($whiteBrush, $calPath)

    # Calendar top bar
    $barH = $ch * 0.27
    $barClip = New-Object System.Drawing.RectangleF($cx, $cy, $cw, $barH)
    $state = $G.Save()
    $G.SetClip($calPath)
    $mintBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(149, 211, 186))
    $G.FillRectangle($mintBrush, $barClip)
    $G.Restore($state)

    # Two calendar rings at top
    $ringW = $Size * 0.065
    $ringH = $Size * 0.13
    $ringY = $cy - ($ringH * 0.45)
    $ringBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(248, 250, 246))
    $ring1 = New-RoundedRectPath -X ($cx + $cw * 0.24 - $ringW / 2) -Y $ringY -W $ringW -H $ringH -R ($ringW / 2)
    $ring2 = New-RoundedRectPath -X ($cx + $cw * 0.76 - $ringW / 2) -Y $ringY -W $ringW -H $ringH -R ($ringW / 2)
    $G.FillPath($ringBrush, $ring1)
    $G.FillPath($ringBrush, $ring2)

    # Minimalist task grid lines + terracotta today dot
    $linePen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(16, 83, 63), [Math]::Max(1.5, $Size * 0.055))
    $linePen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
    $linePen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round

    $row1Y = $cy + $ch * 0.48
    $row2Y = $cy + $ch * 0.70
    $G.DrawLine($linePen, $cx + $cw * 0.20, $row1Y, $cx + $cw * 0.56, $row1Y)
    $G.DrawLine($linePen, $cx + $cw * 0.20, $row2Y, $cx + $cw * 0.78, $row2Y)

    # Terracotta status dot on row 1 right
    $dotSize = $Size * 0.115
    $dotBrush = New-Object System.Drawing.SolidBrush($AccentColor)
    $G.FillEllipse($dotBrush, $cx + $cw * 0.67, $row1Y - $dotSize / 2, $dotSize, $dotSize)

    $bgBrush.Dispose(); $bgPath.Dispose(); $innerPen.Dispose()
    $calPath.Dispose(); $whiteBrush.Dispose(); $mintBrush.Dispose()
    $ringBrush.Dispose(); $ring1.Dispose(); $ring2.Dispose()
    $linePen.Dispose(); $dotBrush.Dispose()
}

# Colors — Warm Sage & Stone
$cForestSage   = [System.Drawing.Color]::FromArgb(16, 83, 63)    # #10533F
$cDeepSage     = [System.Drawing.Color]::FromArgb(12, 62, 47)    # #0C3E2F
$cSageMid      = [System.Drawing.Color]::FromArgb(46, 107, 86)   # #2E6B56
$cMint         = [System.Drawing.Color]::FromArgb(149, 211, 186) # #95D3BA
$cTerracotta   = [System.Drawing.Color]::FromArgb(217, 119, 54)  # #D97736
$cWarmStone    = [System.Drawing.Color]::FromArgb(248, 250, 246) # #F8FAF6
$cStoneLow     = [System.Drawing.Color]::FromArgb(236, 238, 235) # #ECEEEB
$cOutline      = [System.Drawing.Color]::FromArgb(191, 201, 195) # #BFC9C3
$cInk          = [System.Drawing.Color]::FromArgb(25, 28, 26)    # #191C1A
$cMutedInk     = [System.Drawing.Color]::FromArgb(64, 73, 68)    # #404944

# 1. Generate multi-resolution Windows .ico (16, 32, 48, 64, 128, 256) + icon.png (256x256)
$sizes = @(16, 32, 48, 64, 128, 256)
$pngStreams = @()

foreach ($sz in $sizes) {
    $bmp = New-Object System.Drawing.Bitmap($sz, $sz, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.Clear([System.Drawing.Color]::Transparent)

    $margin = [Math]::Max(1, [int]($sz * 0.04))
    Draw-TallyMark -G $g -X $margin -Y $margin -Size ($sz - $margin * 2) -BgColor $cForestSage -AccentColor $cTerracotta
    $g.Dispose()

    if ($sz -eq 256) {
        $bmp.Save((Join-Path $buildDir 'icon.png'), [System.Drawing.Imaging.ImageFormat]::Png)
    }

    $ms = New-Object System.IO.MemoryStream
    $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
    $pngStreams += ,@($sz, $ms.ToArray())
    $ms.Dispose()
    $bmp.Dispose()
}

# Pack PNG frames into ICO format
$icoPath = Join-Path $buildDir 'icon.ico'
$fs = [System.IO.File]::Create($icoPath)
$bw = New-Object System.IO.BinaryWriter($fs)
# ICONDIR header
$bw.Write([UInt16]0)
$bw.Write([UInt16]1)
$bw.Write([UInt16]$pngStreams.Count)

$offset = 6 + (16 * $pngStreams.Count)
foreach ($entry in $pngStreams) {
    $sz = $entry[0]
    $bytes = $entry[1]
    $bw.Write([byte]($(if ($sz -ge 256) { 0 } else { $sz })))
    $bw.Write([byte]($(if ($sz -ge 256) { 0 } else { $sz })))
    $bw.Write([byte]0)
    $bw.Write([byte]0)
    $bw.Write([UInt16]1)
    $bw.Write([UInt16]32)
    $bw.Write([UInt32]$bytes.Length)
    $bw.Write([UInt32]$offset)
    $offset += $bytes.Length
}
foreach ($entry in $pngStreams) {
    $bw.Write([byte[]]$entry[1])
}
$bw.Close()
$fs.Close()
Write-Host "Created $icoPath and icon.png"

# Helper to save 24-bit BMP (NSIS MUI2 requirement)
function Save-Bmp24 {
    param([System.Drawing.Bitmap]$Source, [string]$Path)
    $bmp24 = New-Object System.Drawing.Bitmap($Source.Width, $Source.Height, [System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
    $g2 = [System.Drawing.Graphics]::FromImage($bmp24)
    $g2.DrawImage($Source, 0, 0, $Source.Width, $Source.Height)
    $g2.Dispose()
    $bmp24.Save($Path, [System.Drawing.Imaging.ImageFormat]::Bmp)
    $bmp24.Dispose()
}

# 2. Generate NSIS Installer Sidebar (164x314, 24-bit BMP)
function Create-SidebarBmp {
    param([string]$OutPath, [bool]$IsUninstaller)
    $w = 164; $h = 314
    $bmp = New-Object System.Drawing.Bitmap($w, $h, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit

    $rect = New-Object System.Drawing.Rectangle(0, 0, $w, $h)
    if ($IsUninstaller) {
        $grad = New-Object System.Drawing.Drawing2D.LinearGradientBrush($rect, $cWarmStone, $cStoneLow, 90)
    } else {
        $grad = New-Object System.Drawing.Drawing2D.LinearGradientBrush($rect, $cForestSage, $cDeepSage, 115)
    }
    $g.FillRectangle($grad, $rect)
    $grad.Dispose()

    # Subtle architectural calendar grid lines in background
    $gridColor = if ($IsUninstaller) { [System.Drawing.Color]::FromArgb(45, 112, 121, 116) } else { [System.Drawing.Color]::FromArgb(26, 255, 255, 255) }
    $gridPen = New-Object System.Drawing.Pen($gridColor, 1)
    for ($gx = 24; $gx -lt $w; $gx += 28) { $g.DrawLine($gridPen, $gx, 0, $gx, $h) }
    for ($gy = 24; $gy -lt $h; $gy += 28) { $g.DrawLine($gridPen, 0, $gy, $w, $gy) }
    $gridPen.Dispose()

    # Soft decorative organic glow circle
    $glowColor = if ($IsUninstaller) { [System.Drawing.Color]::FromArgb(28, 153, 71, 3) } else { [System.Drawing.Color]::FromArgb(38, 149, 211, 186) }
    $glowBrush = New-Object System.Drawing.SolidBrush($glowColor)
    $g.FillEllipse($glowBrush, -36, 178, 180, 180)
    $glowBrush.Dispose()

    # Tally Brand Icon
    $markBg = if ($IsUninstaller) { $cForestSage } else { $cSageMid }
    Draw-TallyMark -G $g -X 22 -Y 28 -Size 46 -BgColor $markBg -AccentColor $cTerracotta

    # Brand Name & Tagline
    $titleFont = New-Object System.Drawing.Font('Segoe UI Semibold', 18, [System.Drawing.FontStyle]::Bold)
    $subFont   = New-Object System.Drawing.Font('Segoe UI', 8.5, [System.Drawing.FontStyle]::Regular)
    $pillFont  = New-Object System.Drawing.Font('Segoe UI Semibold', 7.5, [System.Drawing.FontStyle]::Bold)

    $titleBrush = New-Object System.Drawing.SolidBrush($(if ($IsUninstaller) { $cInk } else { $cWarmStone }))
    $subBrush   = New-Object System.Drawing.SolidBrush($(if ($IsUninstaller) { $cMutedInk } else { [System.Drawing.Color]::FromArgb(205, 233, 220) }))

    $g.DrawString('Tally', $titleFont, $titleBrush, 20, 84)
    $subtitle = if ($IsUninstaller) { "Personal Task Tracker`nUninstall Assistant" } else { "Calm personal`ncalendar & task board" }
    $g.DrawString($subtitle, $subFont, $subBrush, 22, 118)

    # Mini status pills motif (echoing Tally's board UI)
    $pills = @(
        @('Working on it', [System.Drawing.Color]::FromArgb(184, 107, 17)),
        @('Done',          [System.Drawing.Color]::FromArgb(30, 123, 78)),
        @('Local mode',    [System.Drawing.Color]::FromArgb(87, 96, 92))
    )
    $py = 186
    foreach ($p in $pills) {
        $pPath = New-RoundedRectPath -X 22 -Y $py -W 84 -H 20 -R 5
        $pBrush = New-Object System.Drawing.SolidBrush($p[1])
        $g.FillPath($pBrush, $pPath)
        $wBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::White)
        $g.DrawString($p[0], $pillFont, $wBrush, 30, $py + 3)
        $pPath.Dispose(); $pBrush.Dispose(); $wBrush.Dispose()
        $py += 27
    }

    # Bottom accent bar
    $barBrush = New-Object System.Drawing.SolidBrush($cTerracotta)
    $g.FillRectangle($barBrush, 0, $h - 4, $w, 4)
    $barBrush.Dispose()

    # Right hairline divider
    $divPen = New-Object System.Drawing.Pen($cOutline, 1)
    $g.DrawLine($divPen, $w - 1, 0, $w - 1, $h)
    $divPen.Dispose()

    $titleFont.Dispose(); $subFont.Dispose(); $pillFont.Dispose()
    $titleBrush.Dispose(); $subBrush.Dispose()

    Save-Bmp24 -Source $bmp -Path $OutPath
    $bmp.Dispose()
    Write-Host "Created $OutPath"
}

Create-SidebarBmp -OutPath (Join-Path $buildDir 'installerSidebar.bmp') -IsUninstaller $false
Create-SidebarBmp -OutPath (Join-Path $buildDir 'uninstallerSidebar.bmp') -IsUninstaller $true

# 3. Generate NSIS Header Banner (150x57, 24-bit BMP)
$hw = 150; $hh = 57
$hbmp = New-Object System.Drawing.Bitmap($hw, $hh, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$hg = [System.Drawing.Graphics]::FromImage($hbmp)
$hg.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$hg.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
$hg.Clear($cWarmStone)

# Soft sage accent strip on top
$topBar = New-Object System.Drawing.SolidBrush($cForestSage)
$hg.FillRectangle($topBar, 0, 0, $hw, 3)
$topBar.Dispose()

Draw-TallyMark -G $hg -X 102 -Y 11 -Size 36 -BgColor $cForestSage -AccentColor $cTerracotta

$hTitleFont = New-Object System.Drawing.Font('Segoe UI Semibold', 12, [System.Drawing.FontStyle]::Bold)
$hSubFont   = New-Object System.Drawing.Font('Segoe UI', 7.5, [System.Drawing.FontStyle]::Regular)
$hTitleBrush = New-Object System.Drawing.SolidBrush($cForestSage)
$hSubBrush   = New-Object System.Drawing.SolidBrush($cMutedInk)
$hg.DrawString('Tally', $hTitleFont, $hTitleBrush, 16, 13)
$hg.DrawString('Personal Tasks', $hSubFont, $hSubBrush, 16, 33)
$hTitleFont.Dispose(); $hSubFont.Dispose(); $hTitleBrush.Dispose(); $hSubBrush.Dispose()

$headerPath = Join-Path $buildDir 'installerHeader.bmp'
Save-Bmp24 -Source $hbmp -Path $headerPath
$hbmp.Dispose()
Write-Host "Created $headerPath"
