# Рисует иконку приложения (изометрический кубик) -> launcher\app.ico и public\icon.png
Add-Type -AssemblyName System.Drawing
Set-Location $PSScriptRoot

function Draw([int]$s) {
  $bmp = New-Object Drawing.Bitmap $s, $s
  $g = [Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'; $g.Clear([Drawing.Color]::Transparent)
  $cx = $s * 0.5; $top = $s * 0.05; $w = $s * 0.42; $h = $s * 0.24; $d = $s * 0.42
  function P($x, $y) { New-Object Drawing.PointF ([single]$x), ([single]$y) }
  $T = P $cx $top; $TR = P ($cx + $w) ($top + $h); $TL = P ($cx - $w) ($top + $h)
  $C = P $cx ($top + 2 * $h); $BR = P ($cx + $w) ($top + $h + $d); $BL = P ($cx - $w) ($top + $h + $d); $B = P $cx ($top + 2 * $h + $d)
  $faces = @(
    @{ O = $T;  U = $TR; V = $TL; Cols = @('#f1f3f5','#f1f3f5','#f1f3f5','#f1f3f5','#f1f3f5','#f1f3f5','#f1f3f5','#f1f3f5','#f1f3f5') },
    @{ O = $TL; U = $C;  V = $BL; Cols = @('#40c057','#40c057','#40c057','#40c057','#40c057','#40c057','#40c057','#40c057','#40c057') },
    @{ O = $C;  U = $TR; V = $B;  Cols = @('#e03131','#e03131','#e03131','#e03131','#e03131','#e03131','#e03131','#e03131','#e03131') }
  )
  $dark = New-Object Drawing.SolidBrush ([Drawing.ColorTranslator]::FromHtml('#14161a'))
  foreach ($f in $faces) {
    $O = $f.O; $u = P ($f.U.X - $O.X) ($f.U.Y - $O.Y); $v = P ($f.V.X - $O.X) ($f.V.Y - $O.Y)
    $q = { param($a, $b) P ($O.X + $a * $u.X + $b * $v.X) ($O.Y + $a * $u.Y + $b * $v.Y) }
    $g.FillPolygon($dark, [Drawing.PointF[]]@((& $q 0 0), (& $q 1 0), (& $q 1 1), (& $q 0 1)))
    $m = 0.035
    for ($i = 0; $i -lt 3; $i++) { for ($j = 0; $j -lt 3; $j++) {
      $a0 = $i / 3 + $m; $a1 = ($i + 1) / 3 - $m; $b0 = $j / 3 + $m; $b1 = ($j + 1) / 3 - $m
      $br = New-Object Drawing.SolidBrush ([Drawing.ColorTranslator]::FromHtml($f.Cols[$i * 3 + $j]))
      $g.FillPolygon($br, [Drawing.PointF[]]@((& $q $a0 $b0), (& $q $a1 $b0), (& $q $a1 $b1), (& $q $a0 $b1)))
    } }
  }
  $g.Dispose(); return $bmp
}
function PngBytes($bmp) { $ms = New-Object IO.MemoryStream; $bmp.Save($ms, [Drawing.Imaging.ImageFormat]::Png); $ms.ToArray() }

$sizes = 256, 64, 48, 32, 16
$imgs = @(); foreach ($s in $sizes) { $imgs += ,([byte[]](PngBytes (Draw $s))) }
[IO.File]::WriteAllBytes("$PSScriptRoot\..\public\icon.png", $imgs[0])

$out = New-Object IO.MemoryStream; $bw = New-Object IO.BinaryWriter $out
$bw.Write([uint16]0); $bw.Write([uint16]1); $bw.Write([uint16]$sizes.Count)
$offset = 6 + 16 * $sizes.Count
for ($i = 0; $i -lt $sizes.Count; $i++) {
  $s = $sizes[$i]; $b = if ($s -ge 256) { 0 } else { $s }
  $bw.Write([byte]$b); $bw.Write([byte]$b); $bw.Write([byte]0); $bw.Write([byte]0)
  $bw.Write([uint16]1); $bw.Write([uint16]32); $bw.Write([uint32]($imgs[$i].Length)); $bw.Write([uint32]$offset)
  $offset += $imgs[$i].Length
}
foreach ($im in $imgs) { $bw.Write([byte[]]$im) }
[IO.File]::WriteAllBytes("$PSScriptRoot\app.ico", $out.ToArray())
'icon ok'
