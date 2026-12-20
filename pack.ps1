# Собирает dist\GanCubeGamepad.zip (портативная версия с GanCubeGamepad.exe)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
npm.cmd run build
if ($LASTEXITCODE) { throw 'esbuild failed' }
node --check server.js

$d = 'dist\GanCubeGamepad'
Remove-Item dist -Recurse -Force -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force "$d\runtime", "$d\node_modules" | Out-Null

# exe-лаунчер (без консоли, с иконкой)
$csc = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
& $csc /nologo /target:winexe /platform:x64 /codepage:65001 /win32icon:launcher\app.ico /out:"$d\GanCubeGamepad.exe" `
  /r:System.Windows.Forms.dll /r:System.ServiceProcess.dll launcher\Launcher.cs
if ($LASTEXITCODE) { throw 'csc failed' }

& $csc /nologo /target:exe /platform:x64 /out:"$d\MouseHelper.exe" launcher\MouseHelper.cs
if ($LASTEXITCODE) { throw 'csc mouse failed' }
Copy-Item (Get-Command node).Source "$d\runtime\node.exe"
Copy-Item server.js $d
Copy-Item public $d -Recurse
Copy-Item portable\README.txt $d
foreach ($m in 'ws', 'vigemclient') { Copy-Item "node_modules\$m" "$d\node_modules\$m" -Recurse }
Remove-Item "$d\node_modules\vigemclient\build\Release\*" -Include *.pdb, *.ilk, *.exp, *.lib -Force -ErrorAction SilentlyContinue
if (-not (Test-Path ViGEmBus_Setup.exe)) {
  Invoke-WebRequest https://github.com/nefarius/ViGEmBus/releases/download/v1.22.0/ViGEmBus_1.22.0_x64_x86_arm64.exe -OutFile ViGEmBus_Setup.exe
}
Copy-Item ViGEmBus_Setup.exe $d
Compress-Archive "$d" dist\GanCubeGamepad.zip -Force
Get-Item dist\GanCubeGamepad.zip
