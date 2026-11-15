# AudioFork

A lightweight Windows audio router built with **Tauri v2**, **React**, and **TypeScript**. AudioFork allows you to inspect active application audio sessions and route individual application audio outputs to specific playback devices (e.g., soundbars, headphones, virtual cables) independently.

---

## Features

- **Device Enumeration**: Lists all connected playback devices and detects the system default device.
- **Per-Application Audio Routing**: Direct sound output from specific applications (by PID) to dedicated audio endpoints.
- **Volume & Mute Control**: Adjust application-level volumes and mute states individually.
- **Modern UI**: Clean, responsive desktop interface powered by React & Vite.

---

## Project Structure

```text
AudioFork/
├── package.json                  # Frontend dependencies & scripts (npm run tauri dev)
├── index.html                    # Entry HTML for WebView
├── src/                          # React + TypeScript Frontend
│   ├── main.tsx                  # React root mount
│   ├── App.tsx                   # Main layout & device/app refresh state
│   ├── App.css                   # Styling
│   ├── types/
│   │   └── audio.ts              # TS interfaces matching Rust structs (AudioDevice, AppSession)
│   ├── services/
│   │   └── audioApi.ts           # Typed wrappers around Tauri's invoke() calls
│   └── components/
│       ├── DeviceHeader.tsx      # Shows default playback device & quick actions
│       ├── AppSessionRow.tsx     # Single app row (PID/name, volume, mute, output device dropdown)
│       └── AppSessionList.tsx    # Renders all active audio-producing apps
│
└── src-tauri/                    # Rust Backend
    ├── Cargo.toml                # Rust crate dependencies
    ├── tauri.conf.json           # Window dimensions, tray permissions, bundle config
    ├── capabilities/
    │   └── default.json          # Tauri 2 security permissions for frontend-to-backend IPC
    └── src/
        ├── main.rs               # Desktop entry point (invokes lib::run)
        ├── lib.rs                # Initializes Tauri and registers commands
        ├── commands.rs           # #[tauri::command] handlers exposed to React
        ├── models.rs             # Serde-derived models (AudioDevice, AppSession)
        └── audio/                # Windows Core Audio module
            ├── mod.rs            # Public audio exports & COM init helpers
            ├── devices.rs        # IMMDeviceEnumerator logic
            ├── sessions.rs       # IAudioSessionManager2 logic
            └── router.rs         # IPolicyConfig routing logic
```

---

## Prerequisites

- [Node.js](https://nodejs.org/) (v18+)
- [Rust & Cargo](https://rustup.rs/)
- Windows 10/11 (with MSVC Build Tools)

---

## Getting Started

### 1. Install Dependencies

```bash
npm install
```

### 2. Run Development Mode

Run the app with hot reloading for both the frontend and the Tauri backend:

```bash
npm run tauri dev
```

### 3. Build for Production

```bash
npm run tauri build
```

---

## Recommended IDE Setup

- [VS Code](https://code.visualstudio.com/)
- [Tauri Extension](https://marketplace.visualstudio.com/items?itemName=tauri-apps.tauri-vscode)
- [rust-analyzer](https://marketplace.visualstudio.com/items?itemName=rust-lang.rust-analyzer)
