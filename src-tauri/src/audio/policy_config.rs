#![allow(non_snake_case)]
#![allow(dead_code)]

use windows::core::{HRESULT, HSTRING, PCWSTR};
use windows::Win32::Media::Audio::{EDataFlow, ERole};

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

#[windows::core::interface("ab3d4648-e242-459f-b02f-541c70306324")]
pub unsafe trait IAudioPolicyConfigFactory: windows::core::IUnknown {
    pub fn GetPersistedDefaultAudioEndpoint(
        &self,
        pid: u32,
        flow: EDataFlow,
        role: ERole,
        device_id: *mut HSTRING,
    ) -> HRESULT;
    pub fn SetPersistedDefaultAudioEndpoint(
        &self,
        pid: u32,
        flow: EDataFlow,
        role: ERole,
        device_id: HSTRING,
    ) -> HRESULT;
    pub fn ClearAllPersistedApplicationDefaultEndpoints(&self) -> HRESULT;
}

/// Undocumented COM interface used by Windows' own "App volume and device preferences" UI.
/// Available on Windows 10 1803+. CLSID: {2a59116d-6c4f-45e0-a74f-707e3fef9258}
#[windows::core::interface("ab3d4648-e242-459f-b02f-541c70306324")]
pub unsafe trait IAudioPolicyConfigFactory: windows::core::IUnknown {
    pub fn GetPersistedDefaultAudioEndpoint(
        &self,
        pid: u32,
        flow: EDataFlow,
        role: ERole,
        device_id: *mut HSTRING,
    ) -> HRESULT;
    pub fn SetPersistedDefaultAudioEndpoint(
        &self,
        pid: u32,
        flow: EDataFlow,
        role: ERole,
        device_id: HSTRING,
    ) -> HRESULT;
    pub fn ClearAllPersistedApplicationDefaultEndpoints(&self) -> HRESULT;
}
