$ErrorActionPreference = "Stop"

$pkg = Get-Content -Raw "package.json" | ConvertFrom-Json
$version = $pkg.version

$outDir = "release"
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

$nsisExe = "src-tauri\target\release\bundle\nsis\audiofork_${version}_x64-setup.exe"
$nsisSig = "${nsisExe}.sig"
$msiFile = "src-tauri\target\release\bundle\msi\audiofork_${version}_x64_en-US.msi"
$msiSig = "${msiFile}.sig"
$portableExe = "src-tauri\target\release\audiofork.exe"

$platforms = @{}

if (Test-Path $nsisExe) {
  Copy-Item $nsisExe "$outDir\audiofork_${version}_x64-setup.exe" -Force
}
if (Test-Path $nsisSig) {
  Copy-Item $nsisSig "$outDir\audiofork_${version}_x64-setup.exe.sig" -Force
  $sig = (Get-Content -Raw $nsisSig).Trim()
  $nsisUrl = "https://github.com/VimukthiPramudantha/AudioFork/releases/download/v$version/audiofork_${version}_x64-setup.exe"
  $platforms["windows-x86_64"] = @{
    signature = $sig
    url = $nsisUrl
  }
  $platforms["windows-x86_64-nsis"] = @{
    signature = $sig
    url = $nsisUrl
  }
}

if (Test-Path $msiFile) {
  Copy-Item $msiFile "$outDir\audiofork_${version}_x64_en-US.msi" -Force
}
if (Test-Path $msiSig) {
  Copy-Item $msiSig "$outDir\audiofork_${version}_x64_en-US.msi.sig" -Force
  $msiSignature = (Get-Content -Raw $msiSig).Trim()
  $platforms["windows-x86_64-msi"] = @{
    signature = $msiSignature
    url = "https://github.com/VimukthiPramudantha/AudioFork/releases/download/v$version/audiofork_${version}_x64_en-US.msi"
  }
}

if ($platforms.Count -gt 0) {
  $latestJson = @{
    version = $version
    notes = "AudioFork v$version"
    pub_date = (Get-Date).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ")
    platforms = $platforms
  } | ConvertTo-Json -Depth 4
  $utf8NoBom = New-Object System.Text.UTF8Encoding($false)
  [System.IO.File]::WriteAllText((Join-Path (Resolve-Path $outDir) "latest.json"), $latestJson, $utf8NoBom)
}

if (Test-Path $portableExe) {
  $zipPath = "$outDir\AudioFork-portable-x64.zip"
  if (Test-Path $zipPath) { Remove-Item $zipPath -Force }
  Compress-Archive -Path $portableExe -DestinationPath $zipPath
}

Write-Host "Release assets ready in .\$outDir\"
Get-ChildItem $outDir | Select-Object Name, Length
