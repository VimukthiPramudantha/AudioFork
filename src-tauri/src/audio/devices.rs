use crate::models::AudioDevice;

pub fn list_devices() -> Result<Vec<AudioDevice>, String> {
    // Placeholder implementation for IMMDeviceEnumerator logic
    Ok(vec![
        AudioDevice {
            id: "{0.0.0.00000000}.{default-speakers}".to_string(),
            name: "Speakers / Headphones".to_string(),
            is_default: true,
            icon: None,
        },
        AudioDevice {
            id: "{0.0.0.00000000}.{soundbar}".to_string(),
            name: "External Soundbar".to_string(),
            is_default: false,
            icon: None,
        },
    ])
}
