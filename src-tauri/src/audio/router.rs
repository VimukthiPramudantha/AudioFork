#[cfg(windows)]
use crate::audio::policy_config::IPolicyConfig;
#[cfg(windows)]
use windows::core::{GUID, PCWSTR};
#[cfg(windows)]
use windows::Win32::Media::Audio::{eCommunications, eConsole, eMultimedia};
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

pub fn route_pid_to_device(_pid: u32, _device_id: &str) -> Result<(), String> {
    // Placeholder implementation for per-PID routing logic
    Ok(())
}
