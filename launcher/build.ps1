# Builds "Job matches.exe" in the project folder with the C# compiler that comes with Windows.
#   powershell -ExecutionPolicy Bypass -File launcher\build.ps1
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot
$net = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319'
$work = Join-Path ([IO.Path]::GetTempPath()) 'job-matches-build'
New-Item -ItemType Directory -Force $work | Out-Null

# --- Icon: the app's logo (frontend/logo.svg: two bars and a check on a blue tile), at the sizes Windows asks for ---
Add-Type -AssemblyName System.Drawing
$images = foreach ($size in 16, 32, 48, 256) {
  $bitmap = New-Object Drawing.Bitmap $size, $size
  $g = [Drawing.Graphics]::FromImage($bitmap)
  $g.SmoothingMode = 'AntiAlias'
  $d = [single]($size * 0.44)
  $e = [single]($size - 1)
  $tile = New-Object Drawing.Drawing2D.GraphicsPath
  $tile.AddArc(0, 0, $d, $d, 180, 90)
  $tile.AddArc(($e - $d), 0, $d, $d, 270, 90)
  $tile.AddArc(($e - $d), ($e - $d), $d, $d, 0, 90)
  $tile.AddArc(0, ($e - $d), $d, $d, 90, 90)
  $tile.CloseFigure()
  $g.FillPath((New-Object Drawing.SolidBrush ([Drawing.ColorTranslator]::FromHtml('#2b4bd6'))), $tile)
  # Two rising bars, lighter than the check.
  $g.FillRectangle((New-Object Drawing.SolidBrush ([Drawing.Color]::FromArgb(140, 255, 255, 255))), [single]($size * 0.18), [single]($size * 0.57), [single]($size * 0.12), [single]($size * 0.20))
  $g.FillRectangle((New-Object Drawing.SolidBrush ([Drawing.Color]::FromArgb(204, 255, 255, 255))), [single]($size * 0.36), [single]($size * 0.44), [single]($size * 0.12), [single]($size * 0.33))
  $pen = New-Object Drawing.Pen ([Drawing.Color]::White), ([single]($size * 0.11))
  $pen.StartCap = 'Round'; $pen.EndCap = 'Round'; $pen.LineJoin = 'Round'
  $points = [Drawing.PointF[]]@(
    (New-Object Drawing.PointF ($size * 0.57), ($size * 0.56)),
    (New-Object Drawing.PointF ($size * 0.67), ($size * 0.68)),
    (New-Object Drawing.PointF ($size * 0.82), ($size * 0.28)))
  $g.DrawLines($pen, $points)
  $stream = New-Object IO.MemoryStream
  $bitmap.Save($stream, [Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bitmap.Dispose()
  , @($size, $stream.ToArray())
}
$icon = Join-Path $work 'app.ico'
$out = New-Object IO.BinaryWriter ([IO.File]::Create($icon))
$out.Write([uint16]0); $out.Write([uint16]1); $out.Write([uint16]$images.Count)
$offset = 6 + 16 * $images.Count
foreach ($image in $images) {
  $side = [byte]($image[0] % 256)
  $out.Write($side); $out.Write($side); $out.Write([uint16]0); $out.Write([uint16]1); $out.Write([uint16]32)
  $out.Write([uint32]$image[1].Length); $out.Write([uint32]$offset)
  $offset += $image[1].Length
}
foreach ($image in $images) { $out.Write([byte[]]$image[1]) }
$out.Close()

# --- Program ---
$exe = Join-Path $root 'Job matches.exe'
$built = Join-Path $work 'Job matches.exe'
& (Join-Path $net 'csc.exe') /nologo /codepage:65001 /target:winexe /optimize /platform:x64 "/out:$built" "/win32icon:$icon" `
  "/resource:$icon,app.ico" "/win32manifest:$(Join-Path $PSScriptRoot 'app.manifest')" "/lib:$(Join-Path $net 'WPF')" `
  /r:PresentationFramework.dll /r:PresentationCore.dll /r:WindowsBase.dll /r:System.Xaml.dll `
  /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:System.Web.Extensions.dll (Join-Path $PSScriptRoot 'Launcher.cs')
if ($LASTEXITCODE -ne 0) { throw 'The launcher did not build.' }

# An open launcher keeps its file in use: Windows lets that file be renamed, not replaced.
$old = Join-Path $root 'Job matches.old.exe'
Remove-Item $old -Force -ErrorAction SilentlyContinue
$open = $false
try { Copy-Item $built $exe -Force } catch { Move-Item $exe $old -Force; Copy-Item $built $exe; $open = $true }
Remove-Item -Recurse -Force $work
Write-Output "Built $exe"
if ($open) { Write-Output 'The launcher that is open is still the old one. Quit it and open "Job matches.exe" again.' }
