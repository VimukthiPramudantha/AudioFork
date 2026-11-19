#[cfg(windows)]
use crate::audio::policy_config::{IAudioPolicyConfigFactory, IPolicyConfig};
#[cfg(windows)]
use windows::core::{GUID, HSTRING, PCWSTR};
#[cfg(windows)]
use windows::Win32::Media::Audio::{eCommunications, eConsole, eMultimedia, eRender};
#[cfg(windows)]
use windows::Win32::System::Com::{
    CoCreateInstance, CoInitializeEx, CoUninitialize, CLSCTX_ALL, COINIT_MULTITHREADED,
};

#[cfg(windows)]
const CLSID_POLICY_CONFIG_CLIENT: GUID = GUID::from_u128(0x870af99c_171d_4f9e_af0d_e63df40c2bc9);

#[cfg(windows)]
pub fn set_default_device(device_id: &str) -> Result<(), String> {
    unsafe {
        let _ = CoInitializeEx(None, COINIT_MULTITHREADED);

        let policy_config: IPolicyConfig =
            CoCreateInstance(&CLSID_POLICY_CONFIG_CLIENT, None, CLSCTX_ALL)
                .map_err(|e| format!("Failed to create IPolicyConfig client: {:?}", e))?;

        let mut wide_id: Vec<u16> = device_id.encode_utf16().collect();
        wide_id.push(0);
        let pcwstr = PCWSTR(wide_id.as_ptr());

        // Update default device across all 3 roles: Console, Multimedia, and Communications
        policy_config
            .SetDefaultEndpoint(pcwstr, eConsole)
            .ok()
            .map_err(|e| format!("Failed to set default endpoint (eConsole): {:?}", e))?;

        policy_config
            .SetDefaultEndpoint(pcwstr, eMultimedia)
            .ok()
            .map_err(|e| format!("Failed to set default endpoint (eMultimedia): {:?}", e))?;

        policy_config
            .SetDefaultEndpoint(pcwstr, eCommunications)
            .ok()
            .map_err(|e| format!("Failed to set default endpoint (eCommunications): {:?}", e))?;

        CoUninitialize();

        Ok(())
    }
}

#[cfg(not(windows))]
pub fn set_default_device(_device_id: &str) -> Result<(), String> {
    Err("Setting default audio device is only supported on Windows".to_string())
}

#[cfg(windows)]
const CLSID_AUDIO_POLICY_CONFIG: GUID =
    GUID::from_u128(0x2a59116d_6c4f_45e0_a74f_707e3fef9258);

#[cfg(windows)]
pub fn route_pid_to_device(pid: u32, device_id: &str) -> Result<(), String> {
    unsafe {
        let _ = CoInitializeEx(None, COINIT_MULTITHREADED);

        // CoCreateInstance IAudioPolicyConfigFactory (Windows 10 1803+)
        let factory: IAudioPolicyConfigFactory =
            CoCreateInstance(&CLSID_AUDIO_POLICY_CONFIG, None, CLSCTX_ALL).map_err(|e| {
                format!(
                    "Failed to create IAudioPolicyConfigFactory (requires Windows 10 1803+): {:?}",
                    e
                )
            })?;

        // Build HSTRING from the device id string
        let hstr = HSTRING::from(device_id);

        // Set for all three render roles
        factory
            .SetPersistedDefaultAudioEndpoint(pid, eRender, eConsole, hstr.clone())
            .ok()
            .map_err(|e| {
                format!(
                    "SetPersistedDefaultAudioEndpoint(eConsole) failed for pid {}: {:?}",
                    pid, e
                )
            })?;

        factory
            .SetPersistedDefaultAudioEndpoint(pid, eRender, eMultimedia, hstr.clone())
            .ok()
            .map_err(|e| {
                format!(
                    "SetPersistedDefaultAudioEndpoint(eMultimedia) failed for pid {}: {:?}",
                    pid, e
                )
            })?;

        factory
            .SetPersistedDefaultAudioEndpoint(pid, eRender, eCommunications, hstr)
            .ok()
            .map_err(|e| {
                format!(
                    "SetPersistedDefaultAudioEndpoint(eCommunications) failed for pid {}: {:?}",
                    pid, e
                )
            })?;

        CoUninitialize();
        Ok(())
    }
}

#[cfg(not(windows))]
pub fn route_pid_to_device(_pid: u32, _device_id: &str) -> Result<(), String> {
    Err("Per-app audio routing is only supported on Windows 10 1803+".to_string())
}
