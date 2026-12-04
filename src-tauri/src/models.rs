use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AudioDevice {
    pub id: String,
    pub name: String,
    pub is_default: bool,
    pub device_type: String, // "render" (Playback) or "capture" (Recording)
    pub state: String,       // "Active", "Disabled", "NotPresent", "Unplugged"
    pub icon: Option<String>,
    pub volume: Option<f32>,
    pub is_muted: Option<bool>,
    pub battery_level: Option<u8>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppSession {
    pub pid: u32,
    pub app_name: String,
    pub process_name: String,
    pub icon: Option<String>,
    pub volume: f32,
    pub is_muted: bool,
    pub current_device_id: Option<String>,
    pub state: String, // "Active", "Inactive", "Expired"
}
