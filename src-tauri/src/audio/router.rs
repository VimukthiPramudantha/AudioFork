#[cfg(windows)]
use crate::audio::policy_config::{IAudioPolicyConfigFactory, IPolicyConfig};
#[cfg(windows)]
use windows::core::{GUID, HSTRING, PCWSTR};
#[cfg(windows)]
use windows::Win32::Media::Audio::{
    eCommunications, eConsole, eMultimedia, eRender,
    IMMDeviceEnumerator, MMDeviceEnumerator,
};
#[cfg(windows)]
use windows::Win32::System::Com::{
    CoCreateInstance, CoInitializeEx, CoUninitialize, CLSCTX_ALL, COINIT_MULTITHREADED,
};

#[cfg(windows)]
const CLSID_POLICY_CONFIG_CLIENT: GUID = GUID::from_u128(0x870af99c_171d_4f9e_af0d_e63df40c2bc9);

#[cfg(windows)]
const CLSID_AUDIO_POLICY_CONFIG: GUID =
    GUID::from_u128(0x2a59116d_6c4f_45e0_a74f_707e3fef9258);

// ─── Set system-wide default device ────────────────────────────────────────

#[cfg(windows)]
pub fn set_default_device(device_id: &str) -> Result<(), String> {
    unsafe {
        let _ = CoInitializeEx(None, COINIT_MULTITHREADED);

        let policy_config: IPolicyConfig =
            CoCreateInstance(&CLSID_POLICY_CONFIG_CLIENT, None, CLSCTX_ALL)
                .map_err(|e| format!("Failed to create IPolicyConfig: {:?}", e))?;

        let mut wide_id: Vec<u16> = device_id.encode_utf16().collect();
        wide_id.push(0);
        let pcwstr = PCWSTR(wide_id.as_ptr());

        policy_config
            .SetDefaultEndpoint(pcwstr, eConsole)
            .ok()
            .map_err(|e| format!("SetDefaultEndpoint(eConsole): {:?}", e))?;
        policy_config
            .SetDefaultEndpoint(pcwstr, eMultimedia)
            .ok()
            .map_err(|e| format!("SetDefaultEndpoint(eMultimedia): {:?}", e))?;
        policy_config
            .SetDefaultEndpoint(pcwstr, eCommunications)
            .ok()
            .map_err(|e| format!("SetDefaultEndpoint(eCommunications): {:?}", e))?;

        CoUninitialize();
        Ok(())
    }
}

#[cfg(not(windows))]
pub fn set_default_device(_device_id: &str) -> Result<(), String> {
    Err("Setting default audio device is only supported on Windows".to_string())
}

// ─── Per-app routing ────────────────────────────────────────────────────────

/// Try the IAudioPolicyConfigFactory (Windows 10 1803+) approach first.
/// If it fails or returns an error HRESULT, fall back to temporarily making
/// the target device the system default — which causes apps like Chrome,
/// Spotify, VLC etc. to migrate their active WASAPI streams automatically.
#[cfg(windows)]
pub fn route_pid_to_device(pid: u32, device_id: &str) -> Result<(), String> {
    let factory_result = try_policy_config_factory(pid, device_id);

    match factory_result {
        Ok(()) => Ok(()),
        Err(factory_err) => {
            // Fall back: temporarily set system default to the target device.
            // Most apps (Chrome, Spotify, VLC …) respond to OnDefaultDeviceChanged
            // and migrate their WASAPI streams within ~200 ms.
            eprintln!(
                "[AudioFork] IAudioPolicyConfigFactory failed ({}), using fallback",
                factory_err
            );
            fallback_set_default_then_restore(device_id)
        }
    }
}

/// Attempt routing via the undocumented IAudioPolicyConfigFactory COM interface.
/// This is what Windows' own "App volume and device preferences" panel uses.
#[cfg(windows)]
fn try_policy_config_factory(pid: u32, device_id: &str) -> Result<(), String> {
    unsafe {
        let _ = CoInitializeEx(None, COINIT_MULTITHREADED);

        let factory: IAudioPolicyConfigFactory =
            CoCreateInstance(&CLSID_AUDIO_POLICY_CONFIG, None, CLSCTX_ALL).map_err(|e| {
                format!("CoCreateInstance(IAudioPolicyConfigFactory) failed: {:?}", e)
            })?;

        let hstr = HSTRING::from(device_id);

        factory
            .SetPersistedDefaultAudioEndpoint(pid, eRender, eConsole, hstr.clone())
            .ok()
            .map_err(|e| format!("SetPersisted(eConsole) pid={} err={:?}", pid, e))?;

        factory
            .SetPersistedDefaultAudioEndpoint(pid, eRender, eMultimedia, hstr.clone())
            .ok()
            .map_err(|e| format!("SetPersisted(eMultimedia) pid={} err={:?}", pid, e))?;

        factory
            .SetPersistedDefaultAudioEndpoint(pid, eRender, eCommunications, hstr)
            .ok()
            .map_err(|e| format!("SetPersisted(eCommunications) pid={} err={:?}", pid, e))?;

        CoUninitialize();
        Ok(())
    }
}

/// Fallback: get the current default device ID, set target as default (this triggers
/// IMMNotificationClient::OnDefaultDeviceChanged in all audio-producing processes,
/// which causes them to migrate their streams), then restore the original default
/// in a background thread after 800 ms so other apps aren't disrupted for long.
#[cfg(windows)]
fn fallback_set_default_then_restore(target_device_id: &str) -> Result<(), String> {
    use windows::Win32::System::Com::CoTaskMemFree;

    // 1. Read the current default render device so we can restore it
    let original_id: Option<String> = unsafe {
        let _ = CoInitializeEx(None, COINIT_MULTITHREADED);

        let result = CoCreateInstance::<_, IMMDeviceEnumerator>(&MMDeviceEnumerator, None, CLSCTX_ALL)
            .ok()
            .and_then(|e| e.GetDefaultAudioEndpoint(eRender, eConsole).ok())
            .and_then(|dev| dev.GetId().ok())
            .map(|pwstr| {
                let s = pwstr.to_string().unwrap_or_default();
                CoTaskMemFree(Some(pwstr.as_ptr().cast()));
                s
            });

        CoUninitialize();
        result
    };

    // 2. Set target device as system default (immediately moves streams)
    set_default_device(target_device_id)?;

    // 3. Restore original default after 800 ms on a background thread
    if let Some(orig) = original_id {
        if orig != target_device_id {
            std::thread::spawn(move || {
                std::thread::sleep(std::time::Duration::from_millis(800));
                let _ = set_default_device(&orig);
            });
        }
    }

    Ok(())
}

#[cfg(not(windows))]
pub fn route_pid_to_device(_pid: u32, _device_id: &str) -> Result<(), String> {
    Err("Per-app audio routing is only supported on Windows".to_string())
}
