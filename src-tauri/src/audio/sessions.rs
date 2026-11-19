use crate::models::AppSession;

#[cfg(windows)]
use crate::audio::policy_config::IAudioPolicyConfigFactory;
#[cfg(windows)]
use windows::core::{Interface, GUID, HSTRING, PWSTR};
#[cfg(windows)]
use windows::Win32::Foundation::{CloseHandle, HANDLE};
#[cfg(windows)]
use windows::Win32::Media::Audio::{
    eConsole, eRender, AudioSessionStateActive, AudioSessionStateExpired,
    IAudioSessionControl, IAudioSessionControl2, IAudioSessionEnumerator, IAudioSessionManager2,
    IMMDevice, IMMDeviceCollection, IMMDeviceEnumerator, ISimpleAudioVolume, MMDeviceEnumerator,
    DEVICE_STATE, DEVICE_STATE_ACTIVE,
};
#[cfg(windows)]
use windows::Win32::System::Com::{
    CoCreateInstance, CoInitializeEx, CoTaskMemFree, CoUninitialize, CLSCTX_ALL,
    COINIT_MULTITHREADED,
};
#[cfg(windows)]
use windows::Win32::System::Threading::{
    OpenProcess, QueryFullProcessImageNameW, PROCESS_NAME_FORMAT,
    PROCESS_QUERY_LIMITED_INFORMATION,
};

#[cfg(windows)]
const CLSID_AUDIO_POLICY_CONFIG: GUID =
    GUID::from_u128(0x2a59116d_6c4f_45e0_a74f_707e3fef9258);

#[cfg(windows)]
fn get_persisted_device_for_pid(factory: &IAudioPolicyConfigFactory, pid: u32) -> Option<String> {
    unsafe {
        let mut hstr = HSTRING::default();
        let hr = factory.GetPersistedDefaultAudioEndpoint(pid, eRender, eConsole, &mut hstr);
        if hr.is_ok() && !hstr.is_empty() {
            Some(hstr.to_string())
        } else {
            None
        }
    }
}

#[cfg(windows)]
fn get_process_info(pid: u32) -> (String, String) {
    if pid == 0 {
        return ("System Audio".to_string(), "System".to_string());
    }

    unsafe {
        let handle = match OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid) {
            Ok(h) => h,
            Err(_) => {
                let default_name = format!("Process ({})", pid);
                return (default_name.clone(), default_name);
            }
        };

        struct HandleGuard(HANDLE);
        impl Drop for HandleGuard {
            fn drop(&mut self) {
                unsafe {
                    let _ = CloseHandle(self.0);
                }
            }
        }
        let _guard = HandleGuard(handle);

        let mut buffer = vec![0u16; 1024];
        let mut size = buffer.len() as u32;

        if QueryFullProcessImageNameW(handle, PROCESS_NAME_FORMAT(0), PWSTR(buffer.as_mut_ptr()), &mut size).is_ok() {
            buffer.truncate(size as usize);
            if let Ok(full_path) = String::from_utf16(&buffer) {
                let std_path = std::path::Path::new(&full_path);
                let file_name = std_path
                    .file_name()
                    .and_then(|n| n.to_str())
                    .unwrap_or("Unknown App")
                    .to_string();
                let stem = std_path
                    .file_stem()
                    .and_then(|n| n.to_str())
                    .unwrap_or(&file_name)
                    .to_string();
                return (stem, file_name);
            }
        }

        let fallback = format!("Process ({})", pid);
        (fallback.clone(), fallback)
    }
}

#[cfg(windows)]
pub fn list_sessions() -> Result<Vec<AppSession>, String> {
    unsafe {
        let _ = CoInitializeEx(None, COINIT_MULTITHREADED);

        let enumerator: IMMDeviceEnumerator =
            CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)
                .map_err(|e| format!("Failed to create MMDeviceEnumerator: {:?}", e))?;

        // Enumerate all active render devices so we don't miss sessions routed to secondary devices
        let collection: IMMDeviceCollection = enumerator
            .EnumAudioEndpoints(eRender, DEVICE_STATE(DEVICE_STATE_ACTIVE.0))
            .map_err(|e| format!("Failed to enumerate render endpoints: {:?}", e))?;

        let device_count = collection
            .GetCount()
            .map_err(|e| format!("Failed to get device count: {:?}", e))?;

        // Try to create IAudioPolicyConfigFactory once — used to read persisted per-app routing
        let policy_factory: Option<IAudioPolicyConfigFactory> =
            CoCreateInstance(&CLSID_AUDIO_POLICY_CONFIG, None, CLSCTX_ALL).ok();

        let mut sessions_map: std::collections::HashMap<u32, AppSession> =
            std::collections::HashMap::new();

        for d in 0..device_count {
            let device: IMMDevice = match collection.Item(d) {
                Ok(dev) => dev,
                Err(_) => continue,
            };

            let device_id = device
                .GetId()
                .ok()
                .map(|pwstr| {
                    let s = pwstr.to_string().unwrap_or_default();
                    CoTaskMemFree(Some(pwstr.as_ptr().cast()));
                    s
                })
                .unwrap_or_default();

            // Activate IAudioSessionManager2 on this endpoint
            let session_manager: IAudioSessionManager2 = match device.Activate(CLSCTX_ALL, None) {
                Ok(mgr) => mgr,
                Err(_) => continue,
            };

            let session_enum: IAudioSessionEnumerator = match session_manager.GetSessionEnumerator() {
                Ok(se) => se,
                Err(_) => continue,
            };

            let session_count = session_enum.GetCount().unwrap_or(0);

            for s in 0..session_count {
                let session_control: IAudioSessionControl = match session_enum.GetSession(s) {
                    Ok(sc) => sc,
                    Err(_) => continue,
                };

                let session_control2: IAudioSessionControl2 = match session_control.cast() {
                    Ok(sc2) => sc2,
                    Err(_) => continue,
                };

                let pid = session_control2.GetProcessId().unwrap_or(0);

                let state_enum = session_control.GetState().unwrap_or(AudioSessionStateExpired);
                let state_str = if state_enum == AudioSessionStateActive {
                    "Active"
                } else if state_enum == AudioSessionStateExpired {
                    "Expired"
                } else {
                    "Inactive"
                };

                // Query volume & mute status
                let (volume, is_muted) = if let Ok(vol_ctl) = session_control.cast::<ISimpleAudioVolume>() {
                    let vol = vol_ctl.GetMasterVolume().unwrap_or(1.0);
                    let muted = vol_ctl.GetMute().unwrap_or(false.into()).as_bool();
                    (vol, muted)
                } else {
                    (1.0, false)
                };

                let (app_name, process_name) = get_process_info(pid);

                // Prefer the persisted per-app routing device; fall back to the enumeration device
                let resolved_device_id = policy_factory
                    .as_ref()
                    .and_then(|f| get_persisted_device_for_pid(f, pid))
                    .unwrap_or_else(|| device_id.clone());

                // Add or update session (prefer Active state if session exists on multiple devices)
                let entry = AppSession {
                    pid,
                    app_name,
                    process_name,
                    icon: None,
                    volume,
                    is_muted,
                    current_device_id: Some(resolved_device_id),
                    state: state_str.to_string(),
                };

                if let Some(existing) = sessions_map.get_mut(&pid) {
                    if existing.state != "Active" && state_str == "Active" {
                        *existing = entry;
                    }
                } else {
                    sessions_map.insert(pid, entry);
                }
            }
        }

        CoUninitialize();

        let mut result: Vec<AppSession> = sessions_map.into_values().collect();
        // Sort active applications first, then by app name
        result.sort_by(|a, b| {
            let state_order_a = if a.state == "Active" { 0 } else { 1 };
            let state_order_b = if b.state == "Active" { 0 } else { 1 };
            state_order_a
                .cmp(&state_order_b)
                .then_with(|| a.app_name.to_lowercase().cmp(&b.app_name.to_lowercase()))
        });

        Ok(result)
    }
}

#[cfg(windows)]
pub fn set_session_volume(pid: u32, volume: f32) -> Result<(), String> {
    unsafe {
        let _ = CoInitializeEx(None, COINIT_MULTITHREADED);

        let enumerator: IMMDeviceEnumerator =
            CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)
                .map_err(|e| format!("Failed to create MMDeviceEnumerator: {:?}", e))?;

        let collection: IMMDeviceCollection = enumerator
            .EnumAudioEndpoints(eRender, DEVICE_STATE(DEVICE_STATE_ACTIVE.0))
            .map_err(|e| format!("Failed to enumerate endpoints: {:?}", e))?;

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
                                            let _ = vol_ctl.SetMasterVolume(volume, std::ptr::null());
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
pub fn set_session_mute(pid: u32, mute: bool) -> Result<(), String> {
    unsafe {
        let _ = CoInitializeEx(None, COINIT_MULTITHREADED);

        let enumerator: IMMDeviceEnumerator =
            CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)
                .map_err(|e| format!("Failed to create MMDeviceEnumerator: {:?}", e))?;

        let collection: IMMDeviceCollection = enumerator
            .EnumAudioEndpoints(eRender, DEVICE_STATE(DEVICE_STATE_ACTIVE.0))
            .map_err(|e| format!("Failed to enumerate endpoints: {:?}", e))?;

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
pub fn list_sessions() -> Result<Vec<AppSession>, String> {
    Err("Audio session management is only supported on Windows".to_string())
}

#[cfg(not(windows))]
pub fn set_session_volume(_pid: u32, _volume: f32) -> Result<(), String> {
    Err("Audio session volume is only supported on Windows".to_string())
}

#[cfg(not(windows))]
pub fn set_session_mute(_pid: u32, _mute: bool) -> Result<(), String> {
    Err("Audio session mute is only supported on Windows".to_string())
}
