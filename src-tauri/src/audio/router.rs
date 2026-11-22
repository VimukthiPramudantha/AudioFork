#![allow(unsafe_op_in_unsafe_fn)]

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
use windows::Win32::System::WinRT::{RoInitialize, RO_INIT_MULTITHREADED};

#[cfg(windows)]
const CLSID_POLICY_CONFIG_CLIENT: GUID = GUID::from_u128(0x870af99c_171d_4f9e_af0d_e63df40c2bc9);

// Windows 10 IAudioPolicyConfig IID:
const IID_AUDIO_POLICY_CONFIG_WIN10: GUID = GUID::from_u128(0x2a59116d_6c4f_45e0_a74f_707e3fef9258);
// Windows 11 (21H2+) IAudioPolicyConfig IID:
const IID_AUDIO_POLICY_CONFIG_WIN11: GUID = GUID::from_u128(0xab3d4648_e242_459f_b02f_541c70306324);

// Function pointer signatures dynamically loaded from combase.dll (via kernel32 GetProcAddress)
type WindowsCreateStringFn = unsafe extern "system" fn(
    source_string: *const u16,
    length: u32,
    string: *mut *mut std::ffi::c_void,
) -> i32;

type WindowsDeleteStringFn = unsafe extern "system" fn(string: *mut std::ffi::c_void) -> i32;

type WindowsGetStringRawBufferFn =
    unsafe extern "system" fn(string: *mut std::ffi::c_void, length: *mut u32) -> *const u16;

type RoGetActivationFactoryFn = unsafe extern "system" fn(
    activatable_class_id: *mut std::ffi::c_void,
    iid: *const GUID,
    factory: *mut *mut std::ffi::c_void,
) -> i32;

// Function pointer signature for SetPersistedDefaultAudioEndpoint (Slot 25 in VTable)
// Note: device_id is an HSTRING handle (*mut std::ffi::c_void)
type SetPersistedDefaultAudioEndpointFn = unsafe extern "system" fn(
    this: *mut std::ffi::c_void,
    process_id: u32,
    flow: i32,  // 0 = eRender
    role: i32,  // 0 = eConsole, 1 = eMultimedia, 2 = eCommunications
    device_id: *mut std::ffi::c_void,
) -> i32;

// Function pointer signature for GetPersistedDefaultAudioEndpoint (Slot 26 in VTable)
// Note: out_device_id receives an HSTRING handle (*mut *mut std::ffi::c_void)
type GetPersistedDefaultAudioEndpointFn = unsafe extern "system" fn(
    this: *mut std::ffi::c_void,
    process_id: u32,
    flow: i32,
    role: i32,
    out_device_id: *mut *mut std::ffi::c_void,
) -> i32;

#[cfg(windows)]
#[link(name = "kernel32")]
unsafe extern "system" {
    fn LoadLibraryA(lpLibFileName: *const u8) -> *mut std::ffi::c_void;
    fn GetProcAddress(
        hModule: *mut std::ffi::c_void,
        lpProcName: *const u8,
    ) -> Option<unsafe extern "system" fn() -> isize>;
}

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

// ─── Combase Dynamically Loaded Functions ───────────────────────────────────

#[cfg(windows)]
struct CombaseApi {
    pub create_string: WindowsCreateStringFn,
    pub delete_string: WindowsDeleteStringFn,
    pub get_string_raw_buffer: WindowsGetStringRawBufferFn,
    pub get_activation_factory: RoGetActivationFactoryFn,
}

#[cfg(windows)]
unsafe fn get_combase_api() -> Result<CombaseApi, String> {
    let combase_name = b"combase.dll\0";
    let h_combase = LoadLibraryA(combase_name.as_ptr());
    if h_combase.is_null() {
        return Err("Failed to load combase.dll".to_string());
    }

    let p_create_str = GetProcAddress(h_combase, b"WindowsCreateString\0".as_ptr())
        .ok_or_else(|| "Failed to get WindowsCreateString from combase.dll".to_string())?;
    let p_delete_str = GetProcAddress(h_combase, b"WindowsDeleteString\0".as_ptr())
        .ok_or_else(|| "Failed to get WindowsDeleteString from combase.dll".to_string())?;
    let p_get_buffer = GetProcAddress(h_combase, b"WindowsGetStringRawBuffer\0".as_ptr())
        .ok_or_else(|| "Failed to get WindowsGetStringRawBuffer from combase.dll".to_string())?;
    let p_get_factory = GetProcAddress(h_combase, b"RoGetActivationFactory\0".as_ptr())
        .ok_or_else(|| "Failed to get RoGetActivationFactory from combase.dll".to_string())?;

    Ok(CombaseApi {
        create_string: std::mem::transmute(p_create_str),
        delete_string: std::mem::transmute(p_delete_str),
        get_string_raw_buffer: std::mem::transmute(p_get_buffer),
        get_activation_factory: std::mem::transmute(p_get_factory),
    })
}

/// Helper to get the AudioPolicyConfig factory raw pointer
#[cfg(windows)]
unsafe fn get_audio_policy_factory(api: &CombaseApi) -> Result<*mut std::ffi::c_void, String> {
    let _ = RoInitialize(RO_INIT_MULTITHREADED);

    let class_name = "Windows.Media.Internal.AudioPolicyConfig";
    let wide_class_name: Vec<u16> = class_name.encode_utf16().collect();
    let mut hstr: *mut std::ffi::c_void = std::ptr::null_mut();

    let create_hr = (api.create_string)(
        wide_class_name.as_ptr(),
        wide_class_name.len() as u32,
        &mut hstr,
    );
    if create_hr < 0 || hstr.is_null() {
        return Err(format!("WindowsCreateString failed: 0x{:08X}", create_hr as u32));
    }

    let mut factory_ptr: *mut std::ffi::c_void = std::ptr::null_mut();

    // Try Windows 10 IID first
    let mut hr = (api.get_activation_factory)(
        hstr,
        &IID_AUDIO_POLICY_CONFIG_WIN10,
        &mut factory_ptr,
    );

    // If that fails, try Windows 11 IID
    if hr < 0 || factory_ptr.is_null() {
        hr = (api.get_activation_factory)(
            hstr,
            &IID_AUDIO_POLICY_CONFIG_WIN11,
            &mut factory_ptr,
        );
    }

    (api.delete_string)(hstr);

    if hr < 0 || factory_ptr.is_null() {
        return Err(format!(
            "RoGetActivationFactory(Windows.Media.Internal.AudioPolicyConfig) failed: HRESULT 0x{:08X}",
            hr as u32
        ));
    }

    Ok(factory_ptr)
}

// ─── Per-app routing ────────────────────────────────────────────────────────

const MMDEVAPI_TOKEN: &str = r"\\?\SWD#MMDEVAPI#";
const DEVINTERFACE_AUDIO_RENDER: &str = "#{e6327cad-dcec-4949-ae8a-991e976a79d2}";
const DEVINTERFACE_AUDIO_CAPTURE: &str = "#{2eef81be-33fa-4800-9670-1cd474972c3f}";

/// Formats the raw CoreAudio endpoint device ID (e.g. `{0.0.0.00000000}.{...}`)
/// into the full PnP device interface path expected by AudioPolicyConfig.
fn pack_device_id(device_id: &str, flow: i32) -> String {
    if device_id.is_empty() || device_id.starts_with(r"\\?\") {
        return device_id.to_string();
    }
    let suffix = if flow == 0 {
        DEVINTERFACE_AUDIO_RENDER
    } else {
        DEVINTERFACE_AUDIO_CAPTURE
    };
    format!("{}{}{}", MMDEVAPI_TOKEN, device_id, suffix)
}

/// Unpacks the full PnP device interface path back to the canonical endpoint device ID.
fn unpack_device_id(device_id: &str) -> String {
    let mut s = device_id;
    if let Some(stripped) = s.strip_prefix(MMDEVAPI_TOKEN) {
        s = stripped;
    }
    if let Some(stripped) = s.strip_suffix(DEVINTERFACE_AUDIO_RENDER) {
        s = stripped;
    }
    if let Some(stripped) = s.strip_suffix(DEVINTERFACE_AUDIO_CAPTURE) {
        s = stripped;
    }
    s.to_string()
}

/// Routes a specific process ID (PID) to a chosen audio device permanently.
/// Uses the Windows internal WinRT activation class `Windows.Media.Internal.AudioPolicyConfig`.
/// This matches Windows' own "App volume and device preferences" settings.
#[cfg(windows)]
pub fn route_pid_to_device(pid: u32, device_id: &str) -> Result<(), String> {
    unsafe {
        let api = get_combase_api()?;
        let factory_ptr = get_audio_policy_factory(&api)?;

        // Read VTable pointer from the COM interface instance
        let vtable_ptr = *(factory_ptr as *const *const usize);

        // Slot 25: SetPersistedDefaultAudioEndpoint
        let slot25_fn_ptr = *vtable_ptr.add(25);
        let set_persisted_fn: SetPersistedDefaultAudioEndpointFn =
            std::mem::transmute(slot25_fn_ptr);

        // AudioPolicyConfig expects the full device interface path:
        // \\?\SWD#MMDEVAPI#{deviceId}#{e6327cad-dcec-4949-ae8a-991e976a79d2}
        let full_dev_id = pack_device_id(device_id, 0);

        // Create HSTRING for full_dev_id
        let wide_id: Vec<u16> = full_dev_id.encode_utf16().collect();
        let mut h_device_id: *mut std::ffi::c_void = std::ptr::null_mut();
        let hr = (api.create_string)(wide_id.as_ptr(), wide_id.len() as u32, &mut h_device_id);
        if hr < 0 || h_device_id.is_null() {
            return Err(format!("Failed to create HSTRING for device_id: 0x{:08X}", hr as u32));
        }

        // eRender = 0
        // Set for console (0), multimedia (1), communications (2)
        let mut any_success = false;
        for role in 0..=2 {
            let res = set_persisted_fn(factory_ptr, pid, 0, role, h_device_id);
            if res >= 0 {
                any_success = true;
            } else {
                eprintln!(
                    "[AudioFork] SetPersistedDefaultAudioEndpoint failed for PID {} role {}: HRESULT 0x{:08X}",
                    pid, role, res as u32
                );
            }
        }

        // Clean up HSTRING
        (api.delete_string)(h_device_id);

        // Release the factory COM reference (IUnknown::Release is Slot 2)
        let release_fn_ptr = *vtable_ptr.add(2);
        let release_fn: unsafe extern "system" fn(*mut std::ffi::c_void) -> u32 =
            std::mem::transmute(release_fn_ptr);
        release_fn(factory_ptr);

        if any_success {
            println!("[AudioFork] Successfully routed PID {} to device {}", pid, device_id);
            Ok(())
        } else {
            Err(format!("SetPersistedDefaultAudioEndpoint failed for PID {}", pid))
        }
    }
}

/// Helper function to read the persisted default device for a PID (used by sessions.rs)
#[cfg(windows)]
pub fn get_persisted_device_for_pid(pid: u32) -> Option<String> {
    unsafe {
        let api = get_combase_api().ok()?;
        let factory_ptr = get_audio_policy_factory(&api).ok()?;

        let vtable_ptr = *(factory_ptr as *const *const usize);
        let slot26_fn_ptr = *vtable_ptr.add(26);
        let get_persisted_fn: GetPersistedDefaultAudioEndpointFn =
            std::mem::transmute(slot26_fn_ptr);

        let mut out_hstring: *mut std::ffi::c_void = std::ptr::null_mut();
        // eRender = 0, eConsole = 0
        let res = get_persisted_fn(factory_ptr, pid, 0, 0, &mut out_hstring);

        let result = if res >= 0 && !out_hstring.is_null() {
            let mut length: u32 = 0;
            let raw_buffer = (api.get_string_raw_buffer)(out_hstring, &mut length);
            let s = if !raw_buffer.is_null() && length > 0 {
                let slice = std::slice::from_raw_parts(raw_buffer, length as usize);
                String::from_utf16(slice).ok().map(|s| unpack_device_id(&s))
            } else {
                None
            };
            (api.delete_string)(out_hstring);
            s
        } else {
            None
        };

        // Release the factory
        let release_fn_ptr = *vtable_ptr.add(2);
        let release_fn: unsafe extern "system" fn(*mut std::ffi::c_void) -> u32 =
            std::mem::transmute(release_fn_ptr);
        release_fn(factory_ptr);

        result
    }
}

#[cfg(not(windows))]
pub fn route_pid_to_device(_pid: u32, _device_id: &str) -> Result<(), String> {
    Err("Per-app audio routing is only supported on Windows".to_string())
}

#[cfg(not(windows))]
pub fn get_persisted_device_for_pid(_pid: u32) -> Option<String> {
    None
}
