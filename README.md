# AudioFork

**AudioFork** is a lightweight Windows desktop audio router built with **Tauri v2**, **React**, **TypeScript**, and **Windows WASAPI**. It lets you route individual running applications to any playback device in real time, control per-app and master volumes, monitor live microphone input levels, and keep everything running quietly in the system tray.

![AudioFork Dashboard](Design/HomePage.jpg)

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
- **Glassmorphism & Dark Mode**: Frosted glass UI with Light/Dark theme switching synced to the native Windows title bar.
- **Low-Memory System Tray Mode**: Closing the window sends AudioFork to the taskbar tray and unloads the WebView2 frontend to free ~130 MB of RAM.

---

## System Requirements

- **OS**: Windows 10 or Windows 11 (64-bit / `x64`)
- **Runtime**: Microsoft Edge WebView2 Runtime (pre-installed on Windows 11 and most Windows 10 systems)

---

## Installation

1. Go to the [Releases](../../releases) page and download an installer or the portable build:
   - **`audiofork_setup.exe`** *(Recommended)* — NSIS installer with guided setup.
   - **`audiofork_0.1.0_x64_en-US.msi`** — Standard Windows Installer package.
   - **`AudioFork-portable-x64.zip`** — Extract and run `audiofork.exe` directly; no installer or administrator rights required.
2. If you downloaded an installer, run it. If Windows SmartScreen appears, click **More info → Run anyway**.
3. Launch **AudioFork** from the Start Menu or Desktop shortcut, or run `audiofork.exe` from the extracted portable folder.

The portable build requires Microsoft Edge WebView2 Runtime, which is pre-installed on Windows 11 and most Windows 10 systems. Portable users should update manually by replacing the executable or archive; the in-app updater targets the NSIS installer.

---

## Usage Guide

### 1. Navigation & Layout
- **Sidebar** (collapsed by default): Click the dock icon (`dock_to_left`) in the top-left of the Top Bar to expand or collapse the sidebar.
  - **Routing**: Switch between **All Devices**, **Sounds** (outputs + apps), **Microphone** (inputs), and **App Sessions**.
  - **View**: Switch between **Matrix** (interactive controls) and **Node Graph** (read-only visual map).
  - **Settings**: Opens the Settings modal (Dark Mode toggle).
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
- **Per-App Volume**: Drag the slider on any app card (`0%`–`100%`) or click the speaker icon to mute/unmute that app.
- **Mute All**: Click the **Mute All** (`volume_off`) button in the **Active Apps** header to mute or unmute all visible apps at once.
- **Filter Playing Apps**: Click the **Filter** (`filter_list`) button in the **Active Apps** header to show only apps currently playing audio (`Active` state).
- **Stack / Expand**: Click **Stack** in the **Active Apps** or **Audio Output Endpoints** header to collapse cards into a compact deck, or **Expand** to view all cards.

### 4. Managing Output Devices
- **Master Volume & Mute**: Use the **Master** slider and speaker button on each device card to control the device's system volume.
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

![Audio Input & Live Microphone Meter](Design/AudioInput.png)

### 7. Settings, Dark Mode & Equalizer
- **Dark Mode**: Click **Settings** in the sidebar and toggle **Dark Mode** on or off. Your preference is saved automatically, and the native Windows title bar updates to match.
- **5-Band Equalizer**: Click the **Equalizer** (`tune`) icon in the Top Bar to adjust `60 Hz`, `230 Hz`, `910 Hz`, `3.6 kHz`, and `14 kHz` (`-12 dB` to `+12 dB`) or click **Reset**.

![Settings Section](Design/SettingsSection.png)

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

- **Frontend**: React 18, TypeScript, Vite, `react-hot-toast`, Material Symbols Outlined
- **Desktop Shell**: Tauri v2 (`tray-icon`, `tauri-plugin-opener`)
- **Backend (Windows)**: Rust, `windows` crate (WASAPI `IMMDeviceEnumerator`, `IAudioSessionManager2`, `IAudioEndpointVolume`, and undocumented `IPolicyConfig` for per-app endpoint routing)

---

## Project Structure

```text
AudioFork/
├── .github/workflows/
│   └── build.yml               # Windows CI build & tag-based GitHub Release
├── Design/
│   └── HomePage.jpg            # Dashboard preview image
├── public/
│   └── icon.svg                # Web favicon
├── src/
│   ├── components/
│   │   ├── apps/               # ActiveAppsSection & app session components
│   │   ├── devices/            # OutputEndpointsSection & AudioInputSection
│   │   ├── layout/             # Sidebar, TopBar, BottomStatusBar
│   │   ├── routing/            # ConnectionLinesOverlay & NodeGraphView
│   │   └── ui/                 # Shared UI icons & menu helpers
│   ├── services/
│   │   └── audioApi.ts         # Tauri invoke wrappers
│   ├── styles/
│   │   ├── base.css            # Tokens, dark mode, shell, sidebar, topbar
│   │   ├── routing.css         # App cards, endpoints, node graph, snake lines
│   │   └── input-and-modals.css# Mic meter, status bar, modals, gooey toggle
│   ├── types/
│   │   └── audio.ts            # AudioDevice & AppSession interfaces
│   ├── App.tsx                 # Main application state & layout
│   └── App.css                 # Modular CSS entry point
└── src-tauri/
    ├── icons/                  # App & installer icons (.png, .ico)
    ├── src/
    │   ├── audio/              # devices.rs, sessions.rs, router.rs, policy_config.rs
    │   ├── commands.rs         # Async Tauri commands (spawn_blocking)
    │   ├── lib.rs              # Tray icon, window lifecycle & Tauri builder
    │   └── models.rs           # Rust/Serde models
    └── tauri.conf.json         # Window, bundle & NSIS installer config
```

---

## CI/CD & Releases

- Every push or pull request to `main` / `master` runs [.github/workflows/build.yml](.github/workflows/build.yml) on `windows-latest` to build and upload the `.msi` and `.exe` installers as workflow artifacts.
- Pushing a version tag (e.g. `git tag v0.1.0 && git push origin v0.1.0`) automatically creates a **GitHub Release** with generated release notes and attaches both Windows installers.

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

Contributions, bug reports, and feature requests are welcome!

1. Fork the repository.
2. Create a feature branch (`git checkout -b feat/my-feature`).
3. Commit your changes and open a Pull Request.

---

## License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for details (if present).
