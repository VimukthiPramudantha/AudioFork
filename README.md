<div align="center">

# AudioFork

### Every app, its own output.

A lightweight Windows desktop audio router built with **Tauri v2**, **React**, **TypeScript**, and **Rust (Windows WASAPI)**.

[![GitHub all releases](https://img.shields.io/github/downloads/VimukthiPramudantha/audiofork/total?label=all%20time%20downloads&style=for-the-badge)](https://github.com/VimukthiPramudantha/audiofork/releases)
[![GitHub release (latest by date)](https://img.shields.io/github/downloads/VimukthiPramudantha/audiofork/latest/total?label=latest%20downloads&style=for-the-badge)](https://github.com/VimukthiPramudantha/audiofork/releases/latest)
[![GitHub release](https://img.shields.io/github/v/release/VimukthiPramudantha/audiofork?label=latest%20version&style=for-the-badge)](https://github.com/VimukthiPramudantha/audiofork/releases/latest)

[![GitHub license](https://img.shields.io/github/license/VimukthiPramudantha/audiofork?style=for-the-badge)](https://github.com/VimukthiPramudantha/audiofork/blob/main/LICENSE)
[![GitHub issues](https://img.shields.io/github/issues/VimukthiPramudantha/audiofork?style=for-the-badge)](https://github.com/VimukthiPramudantha/audiofork/issues)
[![GitHub Workflow Status](https://img.shields.io/github/actions/workflow/status/VimukthiPramudantha/audiofork/build.yml?branch=main&style=for-the-badge)](https://github.com/VimukthiPramudantha/audiofork/actions)

[Download](https://github.com/VimukthiPramudantha/audiofork/releases/latest) • [Features](#features) • [Installation](#installation) • [Build Guide](#building-from-source) • [Contributing](CONTRIBUTING.md) • [Security](SECURITY.md)

<br />

![AudioFork Dashboard](Design/HomePage.jpg)

</div>

**AudioFork** lets you route individual running applications to any playback device in real time—such as keeping music on your speakers while taking calls on your headphones—control per-app and master volumes, monitor live microphone input levels, and keep everything running quietly in the system tray.

---

## Table of Contents

- [Features](#features)
- [System Requirements](#system-requirements)
- [Installation](#installation)
- [Usage Guide](#usage-guide)
  - [1. Navigation & Layout](#1-navigation--layout)
  - [2. Routing Apps to Output Devices](#2-routing-apps-to-output-devices)
  - [3. Volume, Mute & Filtering](#3-volume-mute--filtering)
  - [4. Managing Output Devices](#4-managing-output-devices)
  - [5. Matrix & Node Graph Views](#5-matrix--node-graph-views)
  - [6. Audio Input & Live Microphone Meter](#6-audio-input--live-microphone-meter)
  - [7. Settings, Dark Mode & Equalizer](#7-settings-dark-mode--equalizer)
  - [8. System Tray & Background Mode](#8-system-tray--background-mode)
- [Troubleshooting & FAQ](#troubleshooting--faq)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [CI/CD & Releases](#cicd--releases)
- [Building from Source](#building-from-source)
- [Contributing](#contributing)
- [License](#license)

---

## Features

- **Per-App Audio Routing**: Drag and drop any active application onto an output device to redirect its audio stream immediately without restarting the app.
- **Live Dotted Connection Lines**: Animated snake-style SVG lines visually connect each app card to its assigned output device.
- **Auto-Reordering with Smooth Animation**: Apps automatically reorder to match their target device's position.
- **Matrix & Node Graph Views**: Switch between the interactive **Matrix** dashboard and a read-only **Node Graph** overview.
- **Per-App & Master Controls**: Adjust individual app volumes, mute/unmute single apps or all apps at once, and set default playback/capture devices.
- **Live Microphone Peak Meter**: Real-time input signal peak meter with dBFS readout, hardware preamp gain slider, and per-app mic level monitoring.
- **One-Tap In-App Updater**: Automatically checks GitHub Releases and downloads/installs updates from **Settings → App Update**.
- **Glassmorphism & Dark Mode**: Frosted glass UI with Light/Dark theme switching synced to the native Windows title bar.
- **Low-Memory System Tray Mode**: Closing the window sends AudioFork to the taskbar tray and unloads the WebView2 frontend to free approximately 130 MB of RAM.

---

## System Requirements

- **OS**: Windows 10 (1803 / RS4 or later) or Windows 11 (64-bit / `x64`)
- **Runtime**: Microsoft Edge WebView2 Runtime (pre-installed on Windows 11 and most Windows 10 systems)

---

## Installation

1. Go to the [Releases](https://github.com/VimukthiPramudantha/audiofork/releases/latest) page and download an installer or the portable build:
   - **`audiofork_0.2.0_x64-setup.exe`** *(Recommended)* — NSIS installer with guided setup.
   - **`audiofork_0.2.0_x64_en-US.msi`** — Standard Windows Installer package.
   - **`AudioFork-portable-x64.exe `** — Extract the archive and run `audiofork.exe` directly.
2. If you downloaded an installer, run it. If Windows SmartScreen appears, click **More info → Run anyway**.
3. Launch **AudioFork** from the Start Menu or Desktop shortcut, or run `audiofork.exe` from the extracted portable folder.

Portable users should update manually by replacing the executable or archive; the in-app updater targets the NSIS installer.

---

## Usage Guide

### 1. Navigation & Layout
- **Sidebar** (collapsed by default): Click the dock icon (`dock_to_left`) in the top-left of the Top Bar to expand or collapse the sidebar.
  - **Routing**: Switch between **All Devices**, **Sounds** (outputs + apps), **Microphone** (inputs), and **App Sessions**.
  - **View**: Switch between **Matrix** (interactive controls) and **Node Graph** (read-only visual map).
  - **Settings**: Opens the Settings modal (Dark Mode toggle and App Update).
- **Top Bar**:
  - **Search**: Filter apps and devices in real time by name or process.
  - **Active Only / All Devices**: Toggle between currently connected/active devices and all devices saved on your PC (including disconnected/offline ones).
  - **Refresh (`sync`)**: Manually refresh audio devices and active app sessions (auto-refreshes every 2 seconds).
  - **Equalizer (`tune`)**: Opens the 5-band Equalizer modal.

### 2. Routing Apps to Output Devices
1. In **Active Apps**, locate the application you want to route.
2. Grab the **6-dot drag handle** (`⋮⋮`) on the top-right corner of the app card.
3. Drag it over any device card in **Audio Output Endpoints** (the drop zone highlights) and release.
4. The app's **Target** badge updates immediately, a dotted connection line links the app to the device, and the app card smoothly slides to align with its target device.
5. To reset all apps back to your Windows default playback device, click **Reset All Matrix Links** in the bottom status bar.

### 3. Volume, Mute & Filtering
- **Per-App Volume**: Drag the slider on any app card (`0%`–`100%`), scroll your mouse wheel over the slider or row, or click the speaker icon to mute/unmute that app.
- **Mute All**: Click the **Mute All** (`volume_off`) button in the **Active Apps** header to mute or unmute all visible apps at once.
- **Filter Playing Apps**: Click the **Filter** (`filter_list`) button in the **Active Apps** header to show only apps currently playing audio (`Active` state).
- **Stack / Expand**: Click **Stack** in the **Active Apps** or **Audio Output Endpoints** header to collapse cards into a compact deck, or **Expand** to view all cards.

### 4. Managing Output Devices
- **Master Volume & Mute**: Use the **Master** slider (or mouse wheel) and speaker button on each device card to control the device's system volume.
- **Set Default**: Click **Set Default** on any non-default active device to make it the Windows default playback device.
- **Remove Offline Devices**:
  1. Switch the Top Bar toggle to **All Devices** to view disconnected/offline devices.
  2. Click the **`...`** (`more_horiz`) button on an offline device card.
  3. Click **Remove Device** and confirm. *(Active devices cannot be removed.)*

### 5. Matrix & Node Graph Views
- **Matrix** *(default)*: Full interactive workspace with app cards, output endpoints, drag-and-drop routing, and volume controls.
- **Node Graph**: Clean, read-only visual graph with applications on the left, output devices on the right, and animated dotted snake lines showing every active connection.

![Node Graph View](Design/NodeGraph.png)

### 6. Audio Input & Live Microphone Meter
- **Default Input — Live Signal**: Displays your default microphone's **Hardware Preamp Gain** slider and a real-time **Live Input Signal Peak** VU meter with dBFS readout (green safe zone, amber peak zone, and `0 dB (Clip)` indicator).
- **Other Input Devices**: Lists additional microphones/inputs with their signal levels and a **Set Default** button.
- **Microphone App Routing & Live Levels**: Shows applications currently capturing audio, with per-app mic level meters and mute/volume controls.

![Audio Input & Live Microphone Meter](Design/AudioInput.jpg)

### 7. Settings, Dark Mode & Equalizer
- **Dark Mode**: Click **Settings** in the sidebar and toggle **Dark Mode** on or off. Your preference is saved automatically, and the native Windows title bar updates to match.
- **5-Band Equalizer**: Click the **Equalizer** (`tune`) icon in the Top Bar to adjust `60 Hz`, `230 Hz`, `910 Hz`, `3.6 kHz`, and `14 kHz` (`-12 dB` to `+12 dB`) or click **Reset**.

![Settings Section](Design/SettingsSection.jpg)

### 8. Global Hotkeys & Shortcuts
- **Global Hotkeys (Works in Tray)**: Configure system-wide shortcuts for mic mute, cycling favorite output devices, routing all apps, per-device hotkeys, and routing presets.
- **In-App Shortcuts**: Quick keyboard navigation and actions.

![HotKeys Panel](Design/Hotkeys.jpg)

### 8. System Tray & Background Mode
- Clicking the window's **Close (`✕`)** button minimizes AudioFork to the **Windows taskbar tray** and unloads the WebView2 frontend so only the lightweight Rust backend remains running.
- **Left-click** the tray icon (or right-click → **Show AudioFork**) to reopen the window.
- Right-click the tray icon → **Quit** to exit AudioFork completely.

---

## Troubleshooting & FAQ

- **Why isn't an app showing up in Active Apps?**
  Windows only creates an audio session once an application initializes audio playback. Start playing audio in the app and wait up to 2 seconds (or click **Refresh**).
- **Why isn't System Sounds shown?**
  Windows `System Sounds` (`PID 0`) cannot be routed per-app by WASAPI, so it is hidden from the routing list.
- **Live Input Signal Peak isn't moving:**
  Ensure microphone access is allowed for desktop apps in **Windows Settings → Privacy & security → Microphone**, and that your default input device is not muted.

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, `react-hot-toast`, Material Symbols Outlined
- **Desktop Shell**: Tauri v2 (`tray-icon`, `tauri-plugin-opener`)
- **Backend (Windows)**: Rust, `windows` crate (WASAPI `IMMDeviceEnumerator`, `IAudioSessionManager2`, `IAudioEndpointVolume`, and undocumented `IPolicyConfig` / `AudioPolicyConfig` for per-app endpoint routing)

---

## Project Structure

```text
AudioFork/
├── .github/
│   ├── ISSUE_TEMPLATE/
│   ├── PULL_REQUEST_TEMPLATE/
│   ├── PULL_REQUEST_TEMPLATE.md
│   └── workflows/
│       ├── build.yml           # Windows build & tag-based GitHub Release
│       └── ci.yml              # Continuous integration workflow
├── .vscode/
│   └── extensions.json
├── Design/
│   └── HomePage.jpg            # Dashboard preview image
├── public/
│   ├── icon.svg                # Web favicon
│   ├── tauri.svg
│   └── vite.svg
├── src/
│   ├── assets/                 # Logos and bundled static assets
│   ├── components/
│   │   ├── apps/               # Active app sections and app session cards
│   │   ├── devices/            # Input and output endpoint components
│   │   ├── layout/             # Sidebar, top bar and bottom status bar
│   │   ├── modals/             # Equalizer and settings modals
│   │   ├── routing/            # Connection lines and node graph views
│   │   └── ui/                 # Shared audio icons and menu components
│   ├── hooks/                  # App, audio, drag and updater hooks
│   ├── services/
│   │   └── audioApi.ts         # Tauri invoke wrappers
│   ├── styles/
│   │   ├── base.css            # Tokens, dark mode, shell and layout
│   │   ├── routing.css         # Cards, endpoints, node graph and connections
│   │   └── input-and-modals.css# Microphone, status bar and modal styles
│   ├── types/
│   │   └── audio.ts            # AudioDevice and AppSession interfaces
│   ├── utils/
│   │   └── volumeWheel.ts      # Shared volume wheel behavior
│   ├── App.tsx                 # Main application state and layout
│   ├── App.css                 # Application CSS entry point
│   ├── main.tsx                # React entry point
│   └── vite-env.d.ts
├── src-tauri/
│   ├── capabilities/
│   │   └── default.json        # Tauri capability permissions
│   ├── icons/                  # App and installer icons
│   ├── src/
│   │   ├── audio/              # WASAPI devices, routing, sessions and policy config
│   │   ├── commands.rs         # Tauri commands
│   │   ├── lib.rs              # Tray icon, lifecycle and Tauri builder
│   │   ├── main.rs             # Desktop entry point
│   │   └── models.rs           # Rust/Serde models
│   ├── build.rs
│   ├── Cargo.toml
│   ├── Cargo.lock
│   └── tauri.conf.json         # Window, bundle and installer configuration
├── CODE_OF_CONDUCT.md
├── CONTRIBUTING.md
├── LICENSE
├── README.md
├── SECURITY.md
├── index.html
├── package.json
├── package-lock.json
├── tsconfig.json
├── tsconfig.node.json
└── vite.config.ts
```

---

## CI/CD & Releases

- Every push or pull request to `main` / `master` runs [.github/workflows/build.yml](.github/workflows/build.yml) on `windows-latest` to build and upload the `.msi` and `.exe` installers as workflow artifacts.
- Pushing a version tag (for example, `git tag v0.2.0 && git push origin v0.2.0`) automatically creates a **GitHub Release** with generated release notes and attaches both Windows installers.

---

## Building from Source

### Prerequisites

- [Node.js](https://nodejs.org/) (v20+)
- [Rust](https://www.rust-lang.org/tools/install) (stable toolchain)
- Windows 10/11 SDK & MSVC Build Tools

### Commands

```bash
# Install dependencies
npm ci

# Run in development mode
npm run tauri dev

# Build production installers (.msi & .exe)
npm run tauri build
```

---

## Contributing

Contributions, bug reports, and feature requests are welcome! See [CONTRIBUTING.md](CONTRIBUTING.md) for setup instructions and guidelines.

1. Fork the repository.
2. Create a feature branch (`git checkout -b feat/my-feature`).
3. Commit your changes and open a Pull Request.

---

## Star History

[![Star History Chart](https://api.star-history.com/svg?repos=VimukthiPramudantha/AudioFork&type=Date)](https://star-history.com/#VimukthiPramudantha/AudioFork&Date)

---

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE) for details.
