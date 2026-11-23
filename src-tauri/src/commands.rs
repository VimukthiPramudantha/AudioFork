use crate::audio::{devices, router, sessions};
use crate::models::{AppSession, AudioDevice};

#[tauri::command]
pub fn get_audio_devices() -> Result<Vec<AudioDevice>, String> {
    devices::list_devices()
}

#[tauri::command]
pub fn set_default_audio_device(device_id: String) -> Result<(), String> {
    router::set_default_device(&device_id)
}

#[tauri::command]
pub fn set_device_volume(device_id: String, volume: f32) -> Result<(), String> {
    devices::set_device_volume(&device_id, volume)
}

#[tauri::command]
pub fn set_device_mute(device_id: String, mute: bool) -> Result<(), String> {
    devices::set_device_mute(&device_id, mute)
}

#[tauri::command]
pub fn get_app_sessions() -> Result<Vec<AppSession>, String> {
    sessions::list_sessions()
}

#[tauri::command]
pub fn route_app_to_device(pid: u32, device_id: String) -> Result<(), String> {
    router::route_pid_to_device(pid, &device_id)
}

#[tauri::command]
pub fn set_app_volume(pid: u32, volume: f32) -> Result<(), String> {
    sessions::set_session_volume(pid, volume)
}

#[tauri::command]
pub fn set_app_mute(pid: u32, mute: bool) -> Result<(), String> {
    sessions::set_session_mute(pid, mute)
}
