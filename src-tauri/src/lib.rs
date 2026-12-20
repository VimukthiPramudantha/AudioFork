pub mod audio;
pub mod commands;
pub mod hotkeys;
pub mod models;

use commands::*;
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Manager, RunEvent, WebviewWindowBuilder,
};

fn show_or_create_main_window(app: &AppHandle) {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.show();
        let _ = win.set_focus();
    } else if let Some(win_cfg) = app.config().app.windows.first() {
        if let Ok(builder) = WebviewWindowBuilder::from_config(app, win_cfg) {
            if let Ok(win) = builder.disable_drag_drop_handler().build() {
                let _ = win.set_focus();
            }
        }
    }
}

#[tauri::command]
async fn download_and_run_update(
    app: tauri::AppHandle,
    url: String,
    file_name: String,
) -> Result<(), String> {
    let safe_name = std::path::Path::new(&file_name)
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("AudioFork-Setup.exe")
        .to_string();
    let dest = std::env::temp_dir().join(&safe_name);

    let mut cmd = std::process::Command::new("curl.exe");
    cmd.args(["-fL", "-o"])
        .arg(&dest)
        .arg(&url);

    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }

    let status = cmd
        .status()
        .map_err(|e| format!("Failed to run curl.exe: {}", e))?;

    if !status.success() {
        return Err(format!("Download failed with exit code {:?}", status.code()));
    }

    std::process::Command::new(&dest)
        .spawn()
        .map_err(|e| format!("Failed to launch installer: {}", e))?;

    app.exit(0);
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .setup(|app| {
            let show_item = MenuItem::with_id(app, "show", "Show AudioFork", true, None::<&str>)?;
            let quit_item = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show_item, &quit_item])?;

            let mut tray_builder = TrayIconBuilder::with_id(hotkeys::TRAY_ID)
                .menu(&menu)
                .tooltip("AudioFork")
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "show" => show_or_create_main_window(app),
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        show_or_create_main_window(tray.app_handle());
                    }
                });

            if let Some(icon) = app.default_window_icon() {
                tray_builder = tray_builder.icon(icon.clone());
            }

            tray_builder.build(app)?;

            let saved_hotkeys = hotkeys::load_config(app.handle());
            let _ = hotkeys::register_hotkeys(app.handle(), &saved_hotkeys);

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_audio_devices,
            set_default_audio_device,
            set_device_volume,
            set_device_mute,
            get_app_sessions,
            route_app_to_device,
            set_app_volume,
            set_app_mute,
            get_mic_sessions,
            set_mic_app_volume,
            set_mic_app_mute,
            set_window_theme,
            download_and_run_update,
            hotkeys::get_hotkey_config,
            hotkeys::save_hotkey_config
        ])
        .build(tauri::generate_context!())
        .expect("error while building tauri application");

    app.run(|_app_handle, event| {
        if let RunEvent::ExitRequested { api, code, .. } = event {
            if code.is_none() {
                api.prevent_exit();
            }
        }
    });
}
