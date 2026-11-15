use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AudioDevice {
    pub id: String,
    pub name: String,
    pub is_default: bool,
    pub icon: Option<String>,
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
}
