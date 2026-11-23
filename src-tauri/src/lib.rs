pub mod audio;
pub mod commands;
pub mod models;

use commands::*;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            get_audio_devices,
            set_default_audio_device,
            set_device_volume,
            set_device_mute,
            get_app_sessions,
            route_app_to_device,
            set_app_volume,
            set_app_mute
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
