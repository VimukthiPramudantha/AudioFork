$ErrorActionPreference = "Stop"

$pkg = Get-Content -Raw "package.json" | ConvertFrom-Json
$version = $pkg.version

$outDir = "release"
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

$nsisExe = "src-tauri\target\release\bundle\nsis\audiofork_${version}_x64-setup.exe"
$nsisSig = "${nsisExe}.sig"
$msiFile = "src-tauri\target\release\bundle\msi\audiofork_${version}_x64_en-US.msi"
$portableExe = "src-tauri\target\release\audiofork.exe"

if (Test-Path $nsisExe) {
  Copy-Item $nsisExe "$outDir\AudioFork-setup.exe" -Force
}
if (Test-Path $nsisSig) {
  Copy-Item $nsisSig "$outDir\AudioFork-setup.exe.sig" -Force
}
if (Test-Path $msiFile) {
  Copy-Item $msiFile "$outDir\audiofork_${version}_x64_en-US.msi" -Force
}
if (Test-Path $portableExe) {
  $zipPath = "$outDir\AudioFork-portable-x64.zip"
  if (Test-Path $zipPath) { Remove-Item $zipPath -Force }
  Compress-Archive -Path $portableExe -DestinationPath $zipPath
}

Write-Host "Release assets ready in .\$outDir\"
Get-ChildItem $outDir | Select-Object Name, Length
