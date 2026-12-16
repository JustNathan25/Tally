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

function Draw-TallyBirdMark {
    param(
        [System.Drawing.Graphics]$G,
        [float]$X,
        [float]$Y,
        [float]$Size,
        [System.Drawing.Color]$BgColor
    )
    $radius = $Size * 0.24
    $bgPath = New-RoundedRectPath -X $X -Y $Y -W $Size -H $Size -R $radius

    # Subtle vertical gradient on badge
    $rectF = New-Object System.Drawing.RectangleF($X, $Y, $Size, $Size)
    $bgDark = [System.Drawing.Color]::FromArgb(
        [Math]::Max(0, $BgColor.R - 6),
        [Math]::Max(0, $BgColor.G - 18),
        [Math]::Max(0, $BgColor.B - 14)
    )
    $bgBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush($rectF, $BgColor, $bgDark, 120)
    $G.FillPath($bgBrush, $bgPath)

    # Subtle inner highlight ring
    $innerPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(42, 255, 255, 255), [Math]::Max(1, $Size * 0.02))
    $G.DrawPath($innerPen, $bgPath)

    # Save & scale a 100x100 coordinate space inside the badge
    $state = $G.Save()
    $G.TranslateTransform($X, $Y)
    $s = $Size / 100.0
    $G.ScaleTransform($s, $s)

    # Colors for the 2D Forest Songbird (crisp contrast against deep forest sage badge)
    $cWarmStone   = [System.Drawing.Color]::FromArgb(248, 250, 246) # #F8FAF6
    $cMint        = [System.Drawing.Color]::FromArgb(149, 211, 186) # #95D3BA
    $cMintLight   = [System.Drawing.Color]::FromArgb(178, 236, 212) # #B2ECD4
    $cSageBody    = [System.Drawing.Color]::FromArgb(56, 132, 106)  # #38846A
    $cDeepSage    = [System.Drawing.Color]::FromArgb(16, 83, 63)    # #10533F
    $cTerracotta  = [System.Drawing.Color]::FromArgb(224, 122, 58)  # #E07A3A
    $cBeak        = [System.Drawing.Color]::FromArgb(242, 169, 59)  # #F2A93B
    $cInk         = [System.Drawing.Color]::FromArgb(25, 28, 26)    # #191C1A

    # Perch branch
    $branchPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(180, 149, 211, 186), 3.6)
    $branchPen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
    $branchPen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
    $G.DrawLine($branchPen, 16, 78, 84, 75)

    # Small leaf on branch right
    $leafPath = New-Object System.Drawing.Drawing2D.GraphicsPath
    $leafPath.AddBezier(74, 75, 78, 66, 87, 65, 88, 72)
    $leafPath.AddBezier(88, 72, 84, 77, 77, 77, 74, 75)
    $leafBrush = New-Object System.Drawing.SolidBrush($cMint)
    $G.FillPath($leafBrush, $leafPath)

    # Tiny legs
    $legPen = New-Object System.Drawing.Pen($cWarmStone, 2.4)
    $legPen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
    $legPen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
    $G.DrawLine($legPen, 46, 68, 45, 76)
    $G.DrawLine($legPen, 55, 68, 56, 76)

    # Tail feathers (left)
    $tailPath = New-Object System.Drawing.Drawing2D.GraphicsPath
    $tailPts = @(
        (New-Object System.Drawing.PointF(30, 54)),
        (New-Object System.Drawing.PointF(12, 43)),
        (New-Object System.Drawing.PointF(17, 55)),
        (New-Object System.Drawing.PointF(11, 61)),
        (New-Object System.Drawing.PointF(30, 62))
    )
    $tailPath.AddPolygon($tailPts)
    $tailBrush = New-Object System.Drawing.SolidBrush($cMint)
    $G.FillPath($tailBrush, $tailPath)

    # Plump Songbird Body (Warm Stone / Mint-tinted silhouette for instant readability at 16px-256px)
    $bodyPath = New-Object System.Drawing.Drawing2D.GraphicsPath
    $bodyPath.AddBezier(26, 55, 26, 31, 44, 20, 61, 23)
    $bodyPath.AddBezier(61, 23, 74, 26, 79, 38, 76, 52)
    $bodyPath.AddBezier(76, 52, 72, 67, 56, 72, 41, 70)
    $bodyPath.AddBezier(41, 70, 31, 68, 26, 62, 26, 55)
    $bodyPath.CloseFigure()
    $bodyBrush = New-Object System.Drawing.SolidBrush($cWarmStone)
    $G.FillPath($bodyBrush, $bodyPath)

    # Little crest tuft on head
    $crestPath = New-Object System.Drawing.Drawing2D.GraphicsPath
    $crestPath.AddBezier(50, 23, 47, 14, 55, 13, 59, 22)
    $crestPath.CloseFigure()
    $G.FillPath($bodyBrush, $crestPath)

    # Warm Terracotta Breast (clipped cleanly inside body)
    $bodyState = $G.Save()
    $G.SetClip($bodyPath)
    $breastBrush = New-Object System.Drawing.SolidBrush($cTerracotta)
    $G.FillEllipse($breastBrush, 47, 42, 34, 30)
    $G.Restore($bodyState)

    # Folded Sage Wing with Mint Highlight
    $wingPath = New-Object System.Drawing.Drawing2D.GraphicsPath
    $wingPath.AddBezier(32, 48, 34, 37, 48, 36, 56, 43)
    $wingPath.AddBezier(56, 43, 57, 53, 47, 61, 35, 59)
    $wingPath.AddBezier(35, 59, 31, 56, 31, 52, 32, 48)
    $wingPath.CloseFigure()
    $wingBrush = New-Object System.Drawing.SolidBrush($cSageBody)
    $G.FillPath($wingBrush, $wingPath)

    $wingStripePen = New-Object System.Drawing.Pen($cMintLight, 2.5)
    $wingStripePen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
    $wingStripePen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
    $G.DrawBezier($wingStripePen, 37, 47, 42, 43, 48, 43, 52, 46)

    # Sculpted Amber Beak (right)
    $beakPath = New-Object System.Drawing.Drawing2D.GraphicsPath
    $beakPts = @(
        (New-Object System.Drawing.PointF(74, 35)),
        (New-Object System.Drawing.PointF(88, 39.5)),
        (New-Object System.Drawing.PointF(74, 44.5))
    )
    $beakPath.AddPolygon($beakPts)
    $beakBrush = New-Object System.Drawing.SolidBrush($cBeak)
    $G.FillPath($beakBrush, $beakPath)

    # Expressive Eye + White Catchlight
    $eyeBrush = New-Object System.Drawing.SolidBrush($cInk)
    $G.FillEllipse($eyeBrush, 60.5, 31.5, 7.2, 7.2)
    $whiteBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::White)
    $G.FillEllipse($whiteBrush, 64.2, 32.8, 2.3, 2.3)

    $G.Restore($state)

    $bgBrush.Dispose(); $bgPath.Dispose(); $innerPen.Dispose()
    $branchPen.Dispose(); $leafPath.Dispose(); $leafBrush.Dispose(); $legPen.Dispose()
    $tailPath.Dispose(); $tailBrush.Dispose(); $bodyPath.Dispose(); $bodyBrush.Dispose()
    $crestPath.Dispose(); $breastBrush.Dispose(); $wingPath.Dispose(); $wingBrush.Dispose()
    $wingStripePen.Dispose(); $beakPath.Dispose(); $beakBrush.Dispose()
    $eyeBrush.Dispose(); $whiteBrush.Dispose()
}

# Colors — Warm Sage & Stone
$cForestSage   = [System.Drawing.Color]::FromArgb(16, 83, 63)    # #10533F
$cDeepSage     = [System.Drawing.Color]::FromArgb(12, 62, 47)    # #0C3E2F
$cSageMid      = [System.Drawing.Color]::FromArgb(46, 107, 86)   # #2E6B56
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

    $margin = [Math]::Max(1, [int]($sz * 0.03))
    Draw-TallyBirdMark -G $g -X $margin -Y $margin -Size ($sz - $margin * 2) -BgColor $cForestSage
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

function Save-Bmp24 {
    param([System.Drawing.Bitmap]$Source, [string]$Path)
    $bmp24 = New-Object System.Drawing.Bitmap($Source.Width, $Source.Height, [System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
    $g2 = [System.Drawing.Graphics]::FromImage($bmp24)
    $g2.DrawImage($Source, 0, 0, $Source.Width, $Source.Height)
    $g2.Dispose()
    $bmp24.Save($Path, [System.Drawing.Imaging.ImageFormat]::Bmp)
    $bmp24.Dispose()
}

# 2. Generate NSIS Installer & Uninstaller Sidebars (164x314, 24-bit BMP)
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

    $gridColor = if ($IsUninstaller) { [System.Drawing.Color]::FromArgb(45, 112, 121, 116) } else { [System.Drawing.Color]::FromArgb(26, 255, 255, 255) }
    $gridPen = New-Object System.Drawing.Pen($gridColor, 1)
    for ($gx = 24; $gx -lt $w; $gx += 28) { $g.DrawLine($gridPen, $gx, 0, $gx, $h) }
    for ($gy = 24; $gy -lt $h; $gy += 28) { $g.DrawLine($gridPen, 0, $gy, $w, $gy) }
    $gridPen.Dispose()

    $glowColor = if ($IsUninstaller) { [System.Drawing.Color]::FromArgb(28, 153, 71, 3) } else { [System.Drawing.Color]::FromArgb(38, 149, 211, 186) }
    $glowBrush = New-Object System.Drawing.SolidBrush($glowColor)
    $g.FillEllipse($glowBrush, -36, 178, 180, 180)
    $glowBrush.Dispose()

    # Tally 2D Bird Brand Icon
    $markBg = if ($IsUninstaller) { $cForestSage } else { $cSageMid }
    Draw-TallyBirdMark -G $g -X 22 -Y 26 -Size 50 -BgColor $markBg

    $titleFont = New-Object System.Drawing.Font('Segoe UI Semibold', 18, [System.Drawing.FontStyle]::Bold)
    $subFont   = New-Object System.Drawing.Font('Segoe UI', 8.5, [System.Drawing.FontStyle]::Regular)
    $pillFont  = New-Object System.Drawing.Font('Segoe UI Semibold', 7.5, [System.Drawing.FontStyle]::Bold)

    $titleBrush = New-Object System.Drawing.SolidBrush($(if ($IsUninstaller) { $cInk } else { $cWarmStone }))
    $subBrush   = New-Object System.Drawing.SolidBrush($(if ($IsUninstaller) { $cMutedInk } else { [System.Drawing.Color]::FromArgb(205, 233, 220) }))

    $g.DrawString('Tally', $titleFont, $titleBrush, 20, 86)
    $subtitle = if ($IsUninstaller) { "Personal Task Tracker`nUninstall Assistant" } else { "Calm personal`ncalendar & task board" }
    $g.DrawString($subtitle, $subFont, $subBrush, 22, 120)

    $pills = @(
        @('Working on it', [System.Drawing.Color]::FromArgb(184, 107, 17)),
        @('Done',          [System.Drawing.Color]::FromArgb(30, 123, 78)),
        @('Local mode',    [System.Drawing.Color]::FromArgb(87, 96, 92))
    )
    $py = 188
    foreach ($p in $pills) {
        $pPath = New-RoundedRectPath -X 22 -Y $py -W 84 -H 20 -R 5
        $pBrush = New-Object System.Drawing.SolidBrush($p[1])
        $g.FillPath($pBrush, $pPath)
        $wBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::White)
        $g.DrawString($p[0], $pillFont, $wBrush, 30, $py + 3)
        $pPath.Dispose(); $pBrush.Dispose(); $wBrush.Dispose()
        $py += 27
    }

    $barBrush = New-Object System.Drawing.SolidBrush($cTerracotta)
    $g.FillRectangle($barBrush, 0, $h - 4, $w, 4)
    $barBrush.Dispose()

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

$topBar = New-Object System.Drawing.SolidBrush($cForestSage)
$hg.FillRectangle($topBar, 0, 0, $hw, 3)
$topBar.Dispose()

Draw-TallyBirdMark -G $hg -X 102 -Y 10 -Size 38 -BgColor $cForestSage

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
