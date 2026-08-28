param(
  [switch]$Force
)

$ErrorActionPreference = "Stop"
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$Root = Resolve-Path (Join-Path $PSScriptRoot "..")
$Dest = Join-Path $Root "build\rembg"
$PythonVersion = "3.12.10"
$EmbedUrl = "https://www.python.org/ftp/python/$PythonVersion/python-$PythonVersion-embed-amd64.zip"
$GetPipUrl = "https://bootstrap.pypa.io/get-pip.py"
$ModelName = "isnet-general-use"
$ModelUrl = "https://github.com/danielgatis/rembg/releases/download/v0.0.0/$ModelName.onnx"

if ((Test-Path (Join-Path $Dest "python.exe")) -and -not $Force) {
  Write-Host "rembg bundle already exists at $Dest (pass -Force to rebuild)"
  exit 0
}

if (Test-Path $Dest) {
  Remove-Item $Dest -Recurse -Force
}
New-Item -ItemType Directory -Path $Dest | Out-Null

$Work = Join-Path $Root "build\rembg-work"
if (Test-Path $Work) {
  Remove-Item $Work -Recurse -Force
}
New-Item -ItemType Directory -Path $Work | Out-Null

$ZipPath = Join-Path $Work "python-embed.zip"
Write-Host "Downloading embeddable CPython $PythonVersion"
Invoke-WebRequest -Uri $EmbedUrl -OutFile $ZipPath -UseBasicParsing
Expand-Archive -Path $ZipPath -DestinationPath $Dest -Force

$Pth = Get-ChildItem $Dest -Filter "python*._pth" | Select-Object -First 1
if (-not $Pth) {
  throw "python*._pth not found in $Dest"
}
$ZipName = (Get-ChildItem $Dest -Filter "python*.zip" | Select-Object -First 1).Name
@"
$ZipName
.
Lib\site-packages
import site
"@ | Set-Content -Path $Pth.FullName -Encoding ascii

$GetPip = Join-Path $Work "get-pip.py"
Write-Host "Installing pip"
Invoke-WebRequest -Uri $GetPipUrl -OutFile $GetPip -UseBasicParsing
$Python = Join-Path $Dest "python.exe"
& $Python $GetPip --no-warn-script-location
if ($LASTEXITCODE -ne 0) {
  throw "get-pip.py failed"
}

Write-Host "Installing rembg[cpu]"
& $Python -m pip install --no-warn-script-location --disable-pip-version-check "rembg[cpu]"
if ($LASTEXITCODE -ne 0) {
  throw "pip install rembg[cpu] failed"
}

$ModelDir = Join-Path $Dest $ModelName
New-Item -ItemType Directory -Path $ModelDir -Force | Out-Null
$ModelPath = Join-Path $ModelDir "$ModelName.onnx"
Write-Host "Downloading $ModelName model"
Invoke-WebRequest -Uri $ModelUrl -OutFile $ModelPath -UseBasicParsing

Get-ChildItem $Dest -Recurse -Directory -Filter "__pycache__" | Remove-Item -Recurse -Force
Remove-Item $Work -Recurse -Force

Write-Host "Bundled rembg at $Dest"
