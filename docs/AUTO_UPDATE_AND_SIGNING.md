# Automatic Updates & Release Signing Setup

AudioFork uses **Tauri v2's built-in updater** (`tauri-plugin-updater` + `tauri-plugin-process`) with signed release artifacts published to GitHub Releases.

---

## How In-App Updates Work

1. **Startup, Periodic & Manual Checks:** [`useAppUpdate`](../src/hooks/useAppUpdate.ts) checks `https://github.com/VimukthiPramudantha/AudioFork/releases/latest/download/latest.json` 3 seconds after launch, every 6 hours while running, and on demand via **Settings → App Update**.
2. **Cryptographic Verification:** `tauri-plugin-updater` verifies the downloaded installer's `.sig` signature against the public key (`plugins.updater.pubkey`) embedded in [`src-tauri/tauri.conf.json`](../src-tauri/tauri.conf.json).
3. **Install & Relaunch:** When an update is available, clicking **Download** in Settings streams download progress, installs the update, and relaunches AudioFork automatically.
4. **Error Reporting:** Manual checks surface real failures (network errors, HTTP `404`, signature mismatch) with a toast and inline error message instead of reporting "Already up to date".

---

## Signing Key & CI Setup (Windows PowerShell)

### 1. Generate a Tauri Signing Keypair

> **Note:** If you already have the private key matching the current `plugins.updater.pubkey` in `src-tauri/tauri.conf.json` (key ID `3DEEB45CA42E33A6`), skip this step and reuse that private key. Generating a new keypair will require existing users on older builds to install the next release manually once.

In Windows PowerShell, run from the repository root:

```powershell
# Create the .tauri directory if it doesn't exist
New-Item -ItemType Directory -Force -Path "$env:USERPROFILE\.tauri" | Out-Null

# Generate a new keypair (you will be prompted for an optional password)
npm run tauri signer generate -- -w "$env:USERPROFILE\.tauri\audiofork.key"
```

This creates two files:
- `$env:USERPROFILE\.tauri\audiofork.key` — **private key** (keep secret, never commit to git)
- `$env:USERPROFILE\.tauri\audiofork.key.pub` — **public key** (safe to commit)

### 2. Configure the Public Key (`src-tauri/tauri.conf.json`)

If you generated a new keypair, print the public key and paste its single-line contents into `plugins.updater.pubkey` in [`src-tauri/tauri.conf.json`](../src-tauri/tauri.conf.json):

```powershell
Get-Content -Raw "$env:USERPROFILE\.tauri\audiofork.key.pub"
```

Keep the following settings in `src-tauri/tauri.conf.json`:
- `"bundle": { "createUpdaterArtifacts": true }`
- `"plugins": { "updater": { "endpoints": ["https://github.com/VimukthiPramudantha/AudioFork/releases/latest/download/latest.json"] } }`

> Unsigned CI builds (`.github/workflows/build.yml`) override `createUpdaterArtifacts` to `false` via `TAURI_CONFIG` so PR and push checks pass without signing secrets.

### 3. Configure GitHub Actions Secrets

Copy the private key contents to your clipboard in PowerShell:

```powershell
Get-Content -Raw "$env:USERPROFILE\.tauri\audiofork.key" | Set-Clipboard
```

Then go to **GitHub Repository → Settings → Secrets and variables → Actions** and add:

- **`TAURI_SIGNING_PRIVATE_KEY`**: Paste the full contents of `audiofork.key`.
- **`TAURI_SIGNING_PRIVATE_KEY_PASSWORD`**: The password you entered during key generation (leave unset / omit if you left the password blank).

### 4. Triggering a Signed Release

- **By Git tag (`v*`):**
  ```powershell
  git tag -a v0.2.2 -m "Release v0.2.2"
  git push origin main --follow-tags
  ```
- **Manual dispatch:** Run the **Release** workflow from the **Actions** tab (optionally checking `release_draft` to review before publishing).

The workflow validates that `TAURI_SIGNING_PRIVATE_KEY` is set, builds and signs the Windows NSIS/MSI bundles, and uploads the installers, `.sig` files, and `latest.json` via `tauri-apps/tauri-action@v0` (`includeUpdaterJson: true`).

---

## Local / Manual Release Packaging

To package a signed build locally on Windows after building with signing environment variables set:

```powershell
$env:TAURI_SIGNING_PRIVATE_KEY = Get-Content -Raw "$env:USERPROFILE\.tauri\audiofork.key"
# $env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD = "<your-password>"  # only if encrypted

npm run tauri build
npm run release:pack
```

`scripts/prepare-release.ps1` copies the NSIS/MSI installers and `.sig` files into `release/` (gitignored), creates the portable zip, and writes a UTF-8 (no BOM) `release/latest.json` with URLs matching the exact asset filenames.
