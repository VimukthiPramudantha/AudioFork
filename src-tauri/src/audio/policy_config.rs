#![allow(non_snake_case)]
#![allow(dead_code)]

use windows::core::{HRESULT, PCWSTR};
use windows::Win32::Media::Audio::ERole;

// COM Interface definition for IPolicyConfig (Windows 10 / 11)
#[windows::core::interface("f8679f50-850a-41cf-9c72-430f290290c8")]
pub unsafe trait IPolicyConfig: windows::core::IUnknown {
    pub fn GetMixFormat(&self) -> HRESULT;
    pub fn GetDeviceFormat(&self) -> HRESULT;
    pub fn ResetDeviceFormat(&self) -> HRESULT;
    pub fn SetDeviceFormat(&self) -> HRESULT;
    pub fn GetProcessingPeriod(&self) -> HRESULT;
    pub fn SetProcessingPeriod(&self) -> HRESULT;
    pub fn GetShareMode(&self) -> HRESULT;
    pub fn SetShareMode(&self) -> HRESULT;
    pub fn GetPropertyValue(&self) -> HRESULT;
    pub fn SetPropertyValue(&self) -> HRESULT;
    pub fn SetDefaultEndpoint(&self, wsz_device_id: PCWSTR, role: ERole) -> HRESULT;
    pub fn SetEndpointVisibility(&self) -> HRESULT;
}
