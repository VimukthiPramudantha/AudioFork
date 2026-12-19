use std::fs;
use std::path::PathBuf;
use std::str::FromStr;

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut, ShortcutState};

use crate::audio::{devices, router, sessions};

pub const TRAY_ID: &str = "main-tray";

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HotkeyConfig {
    pub mic_mute_shortcut: Option<String>,
    pub cycle_output_shortcut: Option<String>,
    #[serde(default)]
    pub route_all_to_default_shortcut: Option<String>,
    pub favorite_outputs: Vec<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HotkeyActionEvent {
    pub kind: String,
    pub message: String,
    pub muted: Option<bool>,
    pub device_name: Option<String>,
}

fn config_path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_config_dir()
        .map_err(|e| format!("Failed to resolve app config dir: {}", e))?;
    fs::create_dir_all(&dir)
        .map_err(|e| format!("Failed to create config dir: {}", e))?;
    Ok(dir.join("hotkeys.json"))
}

pub fn load_config(app: &AppHandle) -> HotkeyConfig {
    let Ok(path) = config_path(app) else {
        return HotkeyConfig::default();
    };
    let Ok(raw) = fs::read_to_string(path) else {
        return HotkeyConfig::default();
    };
    serde_json::from_str(&raw).unwrap_or_default()
}

fn save_config_to_disk(app: &AppHandle, config: &HotkeyConfig) -> Result<(), String> {
    let path = config_path(app)?;
    let json = serde_json::to_string_pretty(config)
        .map_err(|e| format!("Failed to serialize hotkey config: {}", e))?;
    fs::write(path, json)
        .map_err(|e| format!("Failed to write hotkey config: {}", e))
}

fn update_tray_tooltip(app: &AppHandle, tooltip: &str) {
    if let Some(tray) = app.tray_by_id(TRAY_ID) {
        let _ = tray.set_tooltip(Some(tooltip));
    }
}

fn handle_mic_mute_toggle(app: &AppHandle) {
    let app = app.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let Ok(list) = devices::list_devices() else {
            return;
        };
        let Some(mic) = list
            .into_iter()
            .find(|d| d.device_type == "capture" && d.is_default && d.state == "Active")
        else {
            let _ = app.emit(
                "hotkey-action",
                HotkeyActionEvent {
                    kind: "error".to_string(),
                    message: "No active default microphone found".to_string(),
                    muted: None,
                    device_name: None,
                },
            );
            return;
        };

        let next_muted = !mic.is_muted.unwrap_or(false);
        if devices::set_device_mute(&mic.id, next_muted).is_ok() {
            let status_text = if next_muted { "Mic Muted" } else { "Mic Live" };
            update_tray_tooltip(&app, &format!("AudioFork — {}", status_text));
            let _ = app.emit(
                "hotkey-action",
                HotkeyActionEvent {
                    kind: "mic-mute".to_string(),
                    message: format!("{}: {}", status_text, mic.name),
                    muted: Some(next_muted),
                    device_name: Some(mic.name),
                },
            );
        }
    });
}

fn handle_cycle_output(app: &AppHandle) {
    let app = app.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let cfg = load_config(&app);
        let Ok(list) = devices::list_devices() else {
            return;
        };
        let active_outputs: Vec<_> = list
            .into_iter()
            .filter(|d| d.device_type == "render" && d.state == "Active")
            .collect();

        if active_outputs.is_empty() {
            return;
        }

        let candidates: Vec<_> = if cfg.favorite_outputs.is_empty() {
            active_outputs
        } else {
            let favs: Vec<_> = active_outputs
                .iter()
                .filter(|d| cfg.favorite_outputs.contains(&d.id))
                .cloned()
                .collect();
            if favs.is_empty() {
                active_outputs
            } else {
                favs
            }
        };

        let current_idx = candidates.iter().position(|d| d.is_default);
        let next_idx = match current_idx {
            Some(idx) => (idx + 1) % candidates.len(),
            None => 0,
        };
        let target = &candidates[next_idx];

        if router::set_default_device(&target.id).is_ok() {
            update_tray_tooltip(&app, &format!("AudioFork — {}", target.name));
            let _ = app.emit(
                "hotkey-action",
                HotkeyActionEvent {
                    kind: "cycle-output".to_string(),
                    message: format!("Output: {}", target.name),
                    muted: None,
                    device_name: Some(target.name.clone()),
                },
            );
        }
    });
}

fn handle_route_all_to_default(app: &AppHandle) {
    let app = app.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let Ok(list) = devices::list_devices() else {
            return;
        };
        let Some(default_out) = list
            .into_iter()
            .find(|d| d.device_type == "render" && d.is_default && d.state == "Active")
        else {
            let _ = app.emit(
                "hotkey-action",
                HotkeyActionEvent {
                    kind: "error".to_string(),
                    message: "No active default output device found".to_string(),
                    muted: None,
                    device_name: None,
                },
            );
            return;
        };

        let Ok(active_sessions) = sessions::list_sessions() else {
            return;
        };

        let mut routed_count = 0usize;
        for session in active_sessions {
            if session.state != "Expired"
                && router::route_pid_to_device(session.pid, &default_out.id).is_ok()
            {
                routed_count += 1;
            }
        }

        let msg = format!(
            "Routed {} app{} to {}",
            routed_count,
            if routed_count == 1 { "" } else { "s" },
            default_out.name
        );
        update_tray_tooltip(&app, &format!("AudioFork — {}", msg));
        let _ = app.emit(
            "hotkey-action",
            HotkeyActionEvent {
                kind: "route-all".to_string(),
                message: msg,
                muted: None,
                device_name: Some(default_out.name),
            },
        );
    });
}

pub fn register_hotkeys(app: &AppHandle, config: &HotkeyConfig) -> Result<(), String> {
    let gs = app.global_shortcut();
    let _ = gs.unregister_all();

    if let Some(raw) = config.mic_mute_shortcut.as_deref() {
        let trimmed = raw.trim();
        if !trimmed.is_empty() {
            let shortcut = Shortcut::from_str(trimmed)
                .map_err(|e| format!("Invalid mic mute shortcut '{}': {}", trimmed, e))?;
            gs.on_shortcut(shortcut, move |app, _shortcut, event| {
                if event.state == ShortcutState::Pressed {
                    handle_mic_mute_toggle(app);
                }
            })
            .map_err(|e| {
                format!(
                    "Could not register mic mute shortcut '{}' (may be in use by another app): {}",
                    trimmed, e
                )
            })?;
        }
    }

    if let Some(raw) = config.cycle_output_shortcut.as_deref() {
        let trimmed = raw.trim();
        if !trimmed.is_empty() {
            let shortcut = Shortcut::from_str(trimmed)
                .map_err(|e| format!("Invalid output cycle shortcut '{}': {}", trimmed, e))?;
            gs.on_shortcut(shortcut, move |app, _shortcut, event| {
                if event.state == ShortcutState::Pressed {
                    handle_cycle_output(app);
                }
            })
            .map_err(|e| {
                format!(
                    "Could not register output cycle shortcut '{}' (may be in use by another app): {}",
                    trimmed, e
                )
            })?;
        }
    }

    if let Some(raw) = config.route_all_to_default_shortcut.as_deref() {
        let trimmed = raw.trim();
        if !trimmed.is_empty() {
            let shortcut = Shortcut::from_str(trimmed).map_err(|e| {
                format!("Invalid route-all shortcut '{}': {}", trimmed, e)
            })?;
            gs.on_shortcut(shortcut, move |app, _shortcut, event| {
                if event.state == ShortcutState::Pressed {
                    handle_route_all_to_default(app);
                }
            })
            .map_err(|e| {
                format!(
                    "Could not register route-all shortcut '{}' (may be in use by another app): {}",
                    trimmed, e
                )
            })?;
        }
    }

    Ok(())
}

#[tauri::command]
pub fn get_hotkey_config(app: AppHandle) -> HotkeyConfig {
    load_config(&app)
}

#[tauri::command]
pub fn save_hotkey_config(app: AppHandle, config: HotkeyConfig) -> Result<(), String> {
    let previous = load_config(&app);
    if let Err(err) = register_hotkeys(&app, &config) {
        let _ = register_hotkeys(&app, &previous);
        return Err(err);
    }
    save_config_to_disk(&app, &config)
}
