use crate::models::AudioDevice;

#[cfg(windows)]
pub fn list_devices() -> Result<Vec<AudioDevice>, String> {
    use windows::Win32::Devices::FunctionDiscovery::PKEY_Device_FriendlyName;
    use windows::Win32::Media::Audio::{
        eMultimedia, eRender, IMMDevice, IMMDeviceCollection, IMMDeviceEnumerator,
        MMDeviceEnumerator, DEVICE_STATE_ACTIVE,
    };
    use windows::Win32::System::Com::{
        CoCreateInstance, CoInitializeEx, CoTaskMemFree, CoUninitialize, CLSCTX_ALL,
        COINIT_MULTITHREADED, STGM_READ,
    };
    use windows::Win32::UI::Shell::PropertiesSystem::IPropertyStore;

    unsafe {
        // Initialize COM for this thread
        let _ = CoInitializeEx(None, COINIT_MULTITHREADED);

        let enumerator: IMMDeviceEnumerator = CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)
            .map_err(|e| format!("Failed to create MMDeviceEnumerator: {:?}", e))?;

        // Retrieve the default audio endpoint ID for comparison
        let default_device_id = enumerator
            .GetDefaultAudioEndpoint(eRender, eMultimedia)
            .ok()
            .and_then(|dev| {
                dev.GetId().ok().map(|pwstr| {
                    let s = pwstr.to_string().unwrap_or_default();
                    CoTaskMemFree(Some(pwstr.as_ptr().cast()));
                    s
                })
            });

        // Enumerate active render (playback) audio endpoints
        let collection: IMMDeviceCollection = enumerator
            .EnumAudioEndpoints(eRender, DEVICE_STATE_ACTIVE)
            .map_err(|e| format!("Failed to enumerate audio endpoints: {:?}", e))?;

        let count = collection
            .GetCount()
            .map_err(|e| format!("Failed to get device count: {:?}", e))?;

        let mut devices = Vec::with_capacity(count as usize);

        for i in 0..count {
            let device: IMMDevice = match collection.Item(i) {
                Ok(dev) => dev,
                Err(_) => continue,
            };

            let id_str = match device.GetId() {
                Ok(pwstr) => {
                    let s = pwstr.to_string().unwrap_or_default();
                    CoTaskMemFree(Some(pwstr.as_ptr().cast()));
                    s
                }
                Err(_) => continue,
            };

            // Get friendly name from PropertyStore
            let mut friendly_name = String::new();
            if let Ok(store) = device.OpenPropertyStore(STGM_READ) {
                let store: IPropertyStore = store;
                if let Ok(prop_val) = store.GetValue(&PKEY_Device_FriendlyName) {
                    if let Ok(name_pwstr) = prop_val.Anonymous.Anonymous.Anonymous.pwszVal.to_string() {
                        friendly_name = name_pwstr;
                    }
                }
            }

            if friendly_name.is_empty() {
                friendly_name = "Unknown Audio Device".to_string();
            }

            let is_default = default_device_id.as_deref() == Some(&id_str);

            devices.push(AudioDevice {
                id: id_str,
                name: friendly_name,
                is_default,
                icon: None,
            });
        }

        CoUninitialize();

        Ok(devices)
    }
}

#[cfg(not(windows))]
pub fn list_devices() -> Result<Vec<AudioDevice>, String> {
    Err("Audio device detection is only supported on Windows".to_string())
}
