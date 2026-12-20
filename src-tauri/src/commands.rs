use crate::audio::{devices, router, sessions};
use crate::models::{AppSession, AudioDevice};

#[tauri::command]
pub async fn get_audio_devices() -> Result<Vec<AudioDevice>, String> {
    tauri::async_runtime::spawn_blocking(devices::list_devices)
        .await
        .map_err(|e| format!("Task join error: {}", e))?
}

#[tauri::command]
pub async fn set_default_audio_device(device_id: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || router::set_default_device(&device_id))
        .await
        .map_err(|e| format!("Task join error: {}", e))?
}

#[tauri::command]
pub async fn set_device_volume(device_id: String, volume: f32) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || devices::set_device_volume(&device_id, volume))
        .await
        .map_err(|e| format!("Task join error: {}", e))?
}

#[tauri::command]
pub async fn set_device_mute(device_id: String, mute: bool) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || devices::set_device_mute(&device_id, mute))
        .await
        .map_err(|e| format!("Task join error: {}", e))?
}

#[tauri::command]
pub async fn get_app_sessions() -> Result<Vec<AppSession>, String> {
    tauri::async_runtime::spawn_blocking(sessions::list_sessions)
        .await
        .map_err(|e| format!("Task join error: {}", e))?
}

#[tauri::command]
pub async fn route_app_to_device(pid: u32, device_id: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || router::route_pid_to_device(pid, &device_id))
        .await
        .map_err(|e| format!("Task join error: {}", e))?
}

#[tauri::command]
pub async fn set_app_volume(pid: u32, volume: f32) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || sessions::set_session_volume(pid, volume))
        .await
        .map_err(|e| format!("Task join error: {}", e))?
}

#[tauri::command]
pub async fn set_app_mute(pid: u32, mute: bool) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || sessions::set_session_mute(pid, mute))
        .await
        .map_err(|e| format!("Task join error: {}", e))?
}

#[tauri::command]
pub async fn get_mic_sessions() -> Result<Vec<AppSession>, String> {
    tauri::async_runtime::spawn_blocking(sessions::list_capture_sessions)
        .await
        .map_err(|e| format!("Task join error: {}", e))?
}

#[tauri::command]
pub async fn set_mic_app_volume(pid: u32, volume: f32) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || sessions::set_capture_session_volume(pid, volume))
        .await
        .map_err(|e| format!("Task join error: {}", e))?
}

#[tauri::command]
pub async fn set_mic_app_mute(pid: u32, mute: bool) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || sessions::set_capture_session_mute(pid, mute))
        .await
        .map_err(|e| format!("Task join error: {}", e))?
}

#[tauri::command]
pub fn set_window_theme(window: tauri::WebviewWindow, dark: bool) -> Result<(), String> {
    let theme = if dark {
        Some(tauri::Theme::Dark)
    } else {
        Some(tauri::Theme::Light)
    };
    window
        .set_theme(theme)
        .map_err(|e| format!("Failed to set window theme: {}", e))
}
