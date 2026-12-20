use crate::models::AppSession;
#[cfg(windows)]
use super::process_info::get_process_info;
#[cfg(windows)]
use std::collections::HashMap;
#[cfg(windows)]
use windows::core::Interface;
#[cfg(windows)]
use windows::Win32::Media::Audio::{
    eCapture, AudioSessionStateActive, AudioSessionStateExpired,
    IAudioSessionControl, IAudioSessionControl2, IAudioSessionEnumerator, IAudioSessionManager2,
    IMMDevice, IMMDeviceCollection, IMMDeviceEnumerator, ISimpleAudioVolume, MMDeviceEnumerator,
    DEVICE_STATE, DEVICE_STATE_ACTIVE,
};
#[cfg(windows)]
use windows::Win32::System::Com::{
    CoCreateInstance, CoInitializeEx, CoTaskMemFree, CoUninitialize, CLSCTX_ALL,
    COINIT_MULTITHREADED,
};

// â”€â”€â”€ Capture (Microphone) Sessions â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

#[cfg(windows)]
pub fn list_capture_sessions() -> Result<Vec<AppSession>, String> {
    unsafe {
        let _ = CoInitializeEx(None, COINIT_MULTITHREADED);

        let enumerator: IMMDeviceEnumerator =
            CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)
                .map_err(|e| format!("Failed to create MMDeviceEnumerator: {:?}", e))?;

        let collection: IMMDeviceCollection = enumerator
            .EnumAudioEndpoints(eCapture, DEVICE_STATE(DEVICE_STATE_ACTIVE.0))
            .map_err(|e| format!("Failed to enumerate capture endpoints: {:?}", e))?;

        let count = collection.GetCount().unwrap_or(0);
        let mut by_pid: HashMap<u32, AppSession> = HashMap::new();

        for i in 0..count {
            let Ok(device): Result<IMMDevice, _> = collection.Item(i) else {
                continue;
            };
            let device_id = device
                .GetId()
                .ok()
                .map(|id| {
                    let s = id.to_string().unwrap_or_default();
                    CoTaskMemFree(Some(id.0.cast()));
                    s
                });

            let Ok(manager) = device.Activate::<IAudioSessionManager2>(CLSCTX_ALL, None) else {
                continue;
            };
            let Ok(session_enum): Result<IAudioSessionEnumerator, _> = manager.GetSessionEnumerator() else {
                continue;
            };

            let session_count = session_enum.GetCount().unwrap_or(0);
            for s in 0..session_count {
                let Ok(session): Result<IAudioSessionControl, _> = session_enum.GetSession(s) else {
                    continue;
                };
                let Ok(state) = session.GetState() else {
                    continue;
                };
                if state == AudioSessionStateExpired {
                    continue;
                }
                let Ok(sc2) = session.cast::<IAudioSessionControl2>() else {
                    continue;
                };
                let pid = sc2.GetProcessId().unwrap_or(0);
                if pid == 0 {
                    continue;
                }

                let (volume, is_muted) = if let Ok(vol_ctl) = session.cast::<ISimpleAudioVolume>() {
                    (
                        vol_ctl.GetMasterVolume().unwrap_or(1.0),
                        vol_ctl.GetMute().map(|b| b.as_bool()).unwrap_or(false),
                    )
                } else {
                    (1.0, false)
                };

                let (app_name, process_name, icon) = get_process_info(pid);
                let state_str = if state == AudioSessionStateActive {
                    "Active".to_string()
                } else {
                    "Inactive".to_string()
                };

                let candidate = AppSession {
                    pid,
                    app_name,
                    process_name,
                    icon,
                    volume,
                    is_muted,
                    current_device_id: device_id.clone(),
                    state: state_str,
                };

                if let Some(existing) = by_pid.get_mut(&pid) {
                    if candidate.state == "Active" && existing.state != "Active" {
                        *existing = candidate;
                    }
                } else {
                    by_pid.insert(pid, candidate);
                }
            }
        }

        CoUninitialize();

        let mut result: Vec<AppSession> = by_pid.into_values().collect();
        result.sort_by(|a, b| {
            let sa = if a.state == "Active" { 0 } else { 1 };
            let sb = if b.state == "Active" { 0 } else { 1 };
            sa.cmp(&sb)
                .then_with(|| a.app_name.to_lowercase().cmp(&b.app_name.to_lowercase()))
        });

        Ok(result)
    }
}

#[cfg(windows)]
pub fn set_capture_session_volume(pid: u32, volume: f32) -> Result<(), String> {
    let clamped = volume.clamp(0.0, 1.0);
    unsafe {
        let _ = CoInitializeEx(None, COINIT_MULTITHREADED);

        let enumerator: IMMDeviceEnumerator =
            CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)
                .map_err(|e| format!("Failed to create MMDeviceEnumerator: {:?}", e))?;

        let collection: IMMDeviceCollection = enumerator
            .EnumAudioEndpoints(eCapture, DEVICE_STATE(DEVICE_STATE_ACTIVE.0))
            .map_err(|e| format!("Failed to enumerate capture endpoints: {:?}", e))?;

        let count = collection.GetCount().unwrap_or(0);
        for i in 0..count {
            if let Ok(device) = collection.Item(i) {
                if let Ok(manager) = device.Activate::<IAudioSessionManager2>(CLSCTX_ALL, None) {
                    if let Ok(session_enum) = manager.GetSessionEnumerator() {
                        let session_count = session_enum.GetCount().unwrap_or(0);
                        for s in 0..session_count {
                            if let Ok(session) = session_enum.GetSession(s) {
                                if let Ok(sc2) = session.cast::<IAudioSessionControl2>() {
                                    if sc2.GetProcessId().unwrap_or(0) == pid {
                                        if let Ok(vol_ctl) = session.cast::<ISimpleAudioVolume>() {
                                            let _ = vol_ctl.SetMasterVolume(clamped, std::ptr::null());
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        CoUninitialize();
        Ok(())
    }
}

#[cfg(windows)]
pub fn set_capture_session_mute(pid: u32, mute: bool) -> Result<(), String> {
    unsafe {
        let _ = CoInitializeEx(None, COINIT_MULTITHREADED);

        let enumerator: IMMDeviceEnumerator =
            CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)
                .map_err(|e| format!("Failed to create MMDeviceEnumerator: {:?}", e))?;

        let collection: IMMDeviceCollection = enumerator
            .EnumAudioEndpoints(eCapture, DEVICE_STATE(DEVICE_STATE_ACTIVE.0))
            .map_err(|e| format!("Failed to enumerate capture endpoints: {:?}", e))?;

        let count = collection.GetCount().unwrap_or(0);
        for i in 0..count {
            if let Ok(device) = collection.Item(i) {
                if let Ok(manager) = device.Activate::<IAudioSessionManager2>(CLSCTX_ALL, None) {
                    if let Ok(session_enum) = manager.GetSessionEnumerator() {
                        let session_count = session_enum.GetCount().unwrap_or(0);
                        for s in 0..session_count {
                            if let Ok(session) = session_enum.GetSession(s) {
                                if let Ok(sc2) = session.cast::<IAudioSessionControl2>() {
                                    if sc2.GetProcessId().unwrap_or(0) == pid {
                                        if let Ok(vol_ctl) = session.cast::<ISimpleAudioVolume>() {
                                            let _ = vol_ctl.SetMute(mute, std::ptr::null());
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        CoUninitialize();
        Ok(())
    }
}

#[cfg(not(windows))]
pub fn list_capture_sessions() -> Result<Vec<AppSession>, String> {
    Err("Capture session management is only supported on Windows".to_string())
}

#[cfg(not(windows))]
pub fn set_capture_session_volume(_pid: u32, _volume: f32) -> Result<(), String> {
    Err("Capture session volume is only supported on Windows".to_string())
}

#[cfg(not(windows))]
pub fn set_capture_session_mute(_pid: u32, _mute: bool) -> Result<(), String> {
    Err("Capture session mute is only supported on Windows".to_string())
}
