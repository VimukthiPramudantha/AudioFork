use crate::models::AppSession;

#[cfg(windows)]
use crate::audio::router::get_persisted_device_for_pid;
#[cfg(windows)]
use windows::core::{Interface, PCWSTR, PWSTR};
#[cfg(windows)]
use windows::Win32::Foundation::{CloseHandle, HANDLE};
#[cfg(windows)]
use windows::Win32::Media::Audio::{
    eRender, AudioSessionStateActive, AudioSessionStateExpired,
    IAudioSessionControl, IAudioSessionControl2, IAudioSessionEnumerator, IAudioSessionManager2,
    IMMDevice, IMMDeviceCollection, IMMDeviceEnumerator, ISimpleAudioVolume, MMDeviceEnumerator,
    DEVICE_STATE, DEVICE_STATE_ACTIVE,
};
#[cfg(windows)]
use windows::Win32::Storage::FileSystem::{GetFileVersionInfoSizeW, GetFileVersionInfoW, VerQueryValueW};
#[cfg(windows)]
use windows::Win32::Storage::Packaging::Appx::{GetPackageFullName, GetPackagePathByFullName};
#[cfg(windows)]
use windows::Win32::System::Com::{
    CoCreateInstance, CoInitializeEx, CoTaskMemFree, CoUninitialize, CLSCTX_ALL,
    COINIT_MULTITHREADED,
};
#[cfg(windows)]
use windows::Win32::System::Diagnostics::ToolHelp::{
    CreateToolhelp32Snapshot, Process32FirstW, Process32NextW, PROCESSENTRY32W, TH32CS_SNAPPROCESS,
};
#[cfg(windows)]
use windows::Win32::System::Threading::{
    OpenProcess, QueryFullProcessImageNameW, PROCESS_NAME_FORMAT,
    PROCESS_QUERY_LIMITED_INFORMATION,
};
#[cfg(windows)]
use windows::Win32::UI::Shell::{
    SHGetFileInfoW, SHGetImageList, SHLoadIndirectString, SHFILEINFOW, SHGFI_ICON,
    SHGFI_LARGEICON, SHGFI_SYSICONINDEX, SHIL_JUMBO,
};
#[cfg(windows)]
use windows::Win32::UI::Controls::{IImageList, ILD_TRANSPARENT};
#[cfg(windows)]
use windows::Win32::UI::WindowsAndMessaging::{DestroyIcon, GetIconInfo, ICONINFO};
#[cfg(windows)]
use windows::Win32::Graphics::Gdi::{
    CreateCompatibleDC, DeleteDC, DeleteObject, GetDC, GetDIBits, GetObjectW, ReleaseDC,
    BITMAP, BITMAPINFO, BITMAPINFOHEADER, BI_RGB, DIB_RGB_COLORS,
};
#[cfg(windows)]
use std::collections::HashMap;
#[cfg(windows)]
use std::sync::{Mutex, OnceLock};

#[cfg(windows)]
#[repr(C)]
#[derive(Clone, Copy)]
struct LangAndCodePage {
    w_language: u16,
    w_code_page: u16,
}

#[cfg(windows)]
fn get_file_description(file_path: &str) -> Option<String> {
    let wide_path: Vec<u16> = file_path.encode_utf16().chain(std::iter::once(0)).collect();
    unsafe {
        let size = GetFileVersionInfoSizeW(PCWSTR(wide_path.as_ptr()), None);
        if size == 0 {
            return None;
        }

        let mut buffer = vec![0u8; size as usize];
        if GetFileVersionInfoW(
            PCWSTR(wide_path.as_ptr()),
            None,
            size,
            buffer.as_mut_ptr().cast(),
        )
        .is_err()
        {
            return None;
        }

        let mut trans_ptr = std::ptr::null_mut();
        let mut trans_len = 0;
        let trans_query: Vec<u16> = "\\VarFileInfo\\Translation\0".encode_utf16().collect();

        let ok = VerQueryValueW(
            buffer.as_ptr().cast(),
            PCWSTR(trans_query.as_ptr()),
            &mut trans_ptr,
            &mut trans_len,
        );

        let (lang, codepage) = if ok.as_bool() && !trans_ptr.is_null() && trans_len >= std::mem::size_of::<LangAndCodePage>() as u32 {
            let translate = *(trans_ptr as *const LangAndCodePage);
            (translate.w_language, translate.w_code_page)
        } else {
            (0x0409, 0x04b0) // Default fallback: US English, Unicode
        };

        // Query FileDescription
        let sub_block_desc = format!(
            "\\StringFileInfo\\{:04x}{:04x}\\FileDescription\0",
            lang, codepage
        );
        let sub_block_desc_wide: Vec<u16> = sub_block_desc.encode_utf16().collect();
        let mut str_ptr = std::ptr::null_mut();
        let mut str_len = 0;

        let ok_desc = VerQueryValueW(
            buffer.as_ptr().cast(),
            PCWSTR(sub_block_desc_wide.as_ptr()),
            &mut str_ptr,
            &mut str_len,
        );

        if ok_desc.as_bool() && !str_ptr.is_null() && str_len > 0 {
            let slice = std::slice::from_raw_parts(str_ptr as *const u16, str_len as usize);
            let desc = String::from_utf16_lossy(slice).trim_matches('\0').trim().to_string();
            if !desc.is_empty() {
                return Some(desc);
            }
        }

        // Fallback to ProductName
        let sub_block_prod = format!(
            "\\StringFileInfo\\{:04x}{:04x}\\ProductName\0",
            lang, codepage
        );
        let sub_block_prod_wide: Vec<u16> = sub_block_prod.encode_utf16().collect();
        let ok_prod = VerQueryValueW(
            buffer.as_ptr().cast(),
            PCWSTR(sub_block_prod_wide.as_ptr()),
            &mut str_ptr,
            &mut str_len,
        );

        if ok_prod.as_bool() && !str_ptr.is_null() && str_len > 0 {
            let slice = std::slice::from_raw_parts(str_ptr as *const u16, str_len as usize);
            let prod = String::from_utf16_lossy(slice).trim_matches('\0').trim().to_string();
            if !prod.is_empty() {
                return Some(prod);
            }
        }

        None
    }
}

#[cfg(windows)]
fn resolve_indirect_or_package_string(raw: &str, package_path: &str) -> String {
    let trimmed = raw.trim();
    if !trimmed.starts_with('@') && !trimmed.starts_with("ms-resource:") {
        return trimmed.to_string();
    }

    // Try SHLoadIndirectString
    let indirect_str = if trimmed.starts_with("ms-resource:") {
        format!("@{{{}\\resources.pri?{}}}", package_path, trimmed)
    } else {
        trimmed.to_string()
    };

    let wide_src: Vec<u16> = indirect_str.encode_utf16().chain(std::iter::once(0)).collect();
    let mut out_buf = vec![0u16; 1024];

    unsafe {
        if SHLoadIndirectString(
            PCWSTR(wide_src.as_ptr()),
            &mut out_buf,
            None,
        )
        .is_ok()
        {
            let len = out_buf.iter().position(|&c| c == 0).unwrap_or(out_buf.len());
            let resolved = String::from_utf16_lossy(&out_buf[..len]).trim().to_string();
            if !resolved.is_empty() {
                return resolved;
            }
        }
    }

    trimmed.to_string()
}

#[cfg(windows)]
fn get_uwp_package_icon(handle: HANDLE) -> Option<String> {
    unsafe {
        let mut name_length = 0u32;
        let _ = GetPackageFullName(handle, &mut name_length, None);
        if name_length == 0 {
            return None;
        }
        let mut package_full_name = vec![0u16; name_length as usize];
        if GetPackageFullName(handle, &mut name_length, Some(PWSTR(package_full_name.as_mut_ptr()))).is_err() {
            return None;
        }

        let mut path_length = 0u32;
        let _ = GetPackagePathByFullName(PCWSTR(package_full_name.as_ptr()), &mut path_length, None);
        if path_length == 0 {
            return None;
        }
        let mut package_path_buf = vec![0u16; path_length as usize];
        if GetPackagePathByFullName(
            PCWSTR(package_full_name.as_ptr()),
            &mut path_length,
            Some(PWSTR(package_path_buf.as_mut_ptr())),
        )
        .is_err()
        {
            return None;
        }

        let len = package_path_buf.iter().position(|&c| c == 0).unwrap_or(package_path_buf.len());
        let package_path = String::from_utf16_lossy(&package_path_buf[..len]);
        let manifest_path = std::path::Path::new(&package_path).join("AppxManifest.xml");
        let manifest_content = std::fs::read_to_string(manifest_path).ok()?;

        let logo_rel = ["Square150x150Logo=\"", "Square44x44Logo=\"", "<Logo>"]
            .iter()
            .find_map(|key| {
                let start = manifest_content.find(key)? + key.len();
                let rest = &manifest_content[start..];
                let end = if key.starts_with('<') {
                    rest.find("</Logo>")?
                } else {
                    rest.find('"')?
                };
                Some(rest[..end].trim().to_string())
            })?;

        let base_logo = std::path::Path::new(&package_path).join(&logo_rel);
        let candidate = if base_logo.exists() {
            Some(base_logo)
        } else {
            // UWP packages often store scaled variants like Logo.scale-200.png
            let parent = base_logo.parent()?;
            let stem = base_logo.file_stem()?.to_str()?;
            std::fs::read_dir(parent)
                .ok()?
                .filter_map(|e| e.ok())
                .map(|e| e.path())
                .find(|p| {
                    p.extension().and_then(|x| x.to_str()) == Some("png")
                        && p.file_name()
                            .and_then(|n| n.to_str())
                            .map(|n| n.starts_with(stem))
                            .unwrap_or(false)
                })
        }?;

        let bytes = std::fs::read(candidate).ok()?;
        Some(format!("data:image/png;base64,{}", base64_encode(&bytes)))
    }
}

#[cfg(windows)]
fn get_uwp_package_display_name(handle: HANDLE) -> Option<String> {
    unsafe {
        let mut name_length = 0u32;
        let _ = GetPackageFullName(handle, &mut name_length, None);
        if name_length == 0 {
            return None;
        }

        let mut package_full_name = vec![0u16; name_length as usize];
        let res = GetPackageFullName(handle, &mut name_length, Some(PWSTR(package_full_name.as_mut_ptr())));
        if res.is_err() {
            return None;
        }

        // Get Package Path
        let mut path_length = 0u32;
        let _ = GetPackagePathByFullName(PCWSTR(package_full_name.as_ptr()), &mut path_length, None);
        if path_length == 0 {
            return None;
        }

        let mut package_path_buf = vec![0u16; path_length as usize];
        let res_path = GetPackagePathByFullName(
            PCWSTR(package_full_name.as_ptr()),
            &mut path_length,
            Some(PWSTR(package_path_buf.as_mut_ptr())),
        );
        if res_path.is_err() {
            return None;
        }

        let package_path_len = package_path_buf.iter().position(|&c| c == 0).unwrap_or(package_path_buf.len());
        let package_path = String::from_utf16_lossy(&package_path_buf[..package_path_len]);

        // Parse AppxManifest.xml to extract DisplayName
        let manifest_path = std::path::Path::new(&package_path).join("AppxManifest.xml");
        if let Ok(manifest_content) = std::fs::read_to_string(manifest_path) {
            // Find VisualElements DisplayName or Properties DisplayName
            let display_name_raw = manifest_content
                .lines()
                .find_map(|line| {
                    if line.contains("<DisplayName>") {
                        let start = line.find("<DisplayName>")? + "<DisplayName>".len();
                        let end = line.find("</DisplayName>")?;
                        Some(line[start..end].trim().to_string())
                    } else if line.contains("DisplayName=\"") {
                        let start = line.find("DisplayName=\"")? + "DisplayName=\"".len();
                        let rest = &line[start..];
                        let end = rest.find('"')?;
                        Some(rest[..end].trim().to_string())
                    } else {
                        None
                    }
                });

            if let Some(raw) = display_name_raw {
                let resolved = resolve_indirect_or_package_string(&raw, &package_path);
                if !resolved.is_empty() && !resolved.starts_with("ms-resource:") {
                    return Some(resolved);
                }
            }
        }

        None
    }
}

/// Known application process names mapped to clean, human-readable display names
fn get_known_app_name(file_stem: &str) -> Option<&'static str> {
    match file_stem.to_lowercase().as_str() {
        "msedge" | "msedgewebview2" => Some("Microsoft Edge"),
        "chrome" => Some("Google Chrome"),
        "firefox" => Some("Mozilla Firefox"),
        "brave" => Some("Brave Browser"),
        "opera" | "opera_gx" => Some("Opera"),
        "spotify" => Some("Spotify"),
        "whatsapp" | "whatsapp.root" => Some("WhatsApp"),
        "discord" | "discordptb" | "discordcanary" => Some("Discord"),
        "slack" => Some("Slack"),
        "telegram" => Some("Telegram"),
        "teams" | "msteams" => Some("Microsoft Teams"),
        "skype" | "skypeapp" => Some("Skype"),
        "zoom" => Some("Zoom"),
        "vlc" => Some("VLC Media Player"),
        "wmplayer" => Some("Windows Media Player"),
        "itunes" => Some("iTunes"),
        "steam" | "steamservice" | "steamwebhelper" => Some("Steam"),
        "epicgameslauncher" => Some("Epic Games"),
        "battlenet" | "battle.net" => Some("Battle.net"),
        "riotclientelectron" | "riotclientservices" => Some("Riot Client"),
        "leagueclient" | "leagueclientux" => Some("League of Legends"),
        "valorant" => Some("VALORANT"),
        "obs64" | "obs32" | "obs" => Some("OBS Studio"),
        "audacity" => Some("Audacity"),
        "devenv" => Some("Visual Studio"),
        "code" => Some("Visual Studio Code"),
        "explorer" => Some("Windows Explorer"),
        _ => None,
    }
}

#[cfg(windows)]
fn base64_encode(data: &[u8]) -> String {
    const TABLE: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::with_capacity((data.len() + 2) / 3 * 4);
    for chunk in data.chunks(3) {
        let b0 = chunk[0] as u32;
        let b1 = if chunk.len() > 1 { chunk[1] as u32 } else { 0 };
        let b2 = if chunk.len() > 2 { chunk[2] as u32 } else { 0 };
        let n = (b0 << 16) | (b1 << 8) | b2;
        out.push(TABLE[((n >> 18) & 63) as usize] as char);
        out.push(TABLE[((n >> 12) & 63) as usize] as char);
        out.push(if chunk.len() > 1 { TABLE[((n >> 6) & 63) as usize] as char } else { '=' });
        out.push(if chunk.len() > 2 { TABLE[(n & 63) as usize] as char } else { '=' });
    }
    out
}

#[cfg(windows)]
fn extract_exe_icon_data_url(exe_path: &str) -> Option<String> {
    static ICON_CACHE: OnceLock<Mutex<HashMap<String, Option<String>>>> = OnceLock::new();
    let cache = ICON_CACHE.get_or_init(|| Mutex::new(HashMap::new()));
    if let Ok(guard) = cache.lock() {
        if let Some(cached) = guard.get(exe_path) {
            return cached.clone();
        }
    }

    let extracted = unsafe {
        let wide_path: Vec<u16> = exe_path.encode_utf16().chain(std::iter::once(0)).collect();
        let mut shfi = SHFILEINFOW::default();

        // Try 256x256 JUMBO icon via SHGetImageList first for crisp high-DPI rendering
        let mut hicon = windows::Win32::UI::WindowsAndMessaging::HICON::default();
        let sys_res = SHGetFileInfoW(
            PCWSTR(wide_path.as_ptr()),
            windows::Win32::Storage::FileSystem::FILE_FLAGS_AND_ATTRIBUTES(0),
            Some(&mut shfi),
            std::mem::size_of::<SHFILEINFOW>() as u32,
            SHGFI_SYSICONINDEX,
        );
        if sys_res != 0 {
            if let Ok(image_list) = SHGetImageList::<IImageList>(SHIL_JUMBO as i32) {
                if let Ok(jumbo_icon) = image_list.GetIcon(shfi.iIcon, ILD_TRANSPARENT.0) {
                    hicon = jumbo_icon;
                }
            }
        }

        // Fallback to standard 32x32 large icon if JUMBO failed
        if hicon.is_invalid() {
            let res = SHGetFileInfoW(
                PCWSTR(wide_path.as_ptr()),
                windows::Win32::Storage::FileSystem::FILE_FLAGS_AND_ATTRIBUTES(0),
                Some(&mut shfi),
                std::mem::size_of::<SHFILEINFOW>() as u32,
                SHGFI_ICON | SHGFI_LARGEICON,
            );
            if res != 0 {
                hicon = shfi.hIcon;
            }
        }

        if hicon.is_invalid() {
            None
        } else {
            let mut icon_info = ICONINFO::default();
            let mut result_url = None;

            if GetIconInfo(hicon, &mut icon_info).is_ok() {
                let hbm = if !icon_info.hbmColor.is_invalid() {
                    icon_info.hbmColor
                } else {
                    icon_info.hbmMask
                };
                let mut bmp = BITMAP::default();
                if GetObjectW(
                    hbm.into(),
                    std::mem::size_of::<BITMAP>() as i32,
                    Some((&mut bmp as *mut BITMAP).cast()),
                ) > 0
                    && bmp.bmWidth > 0
                    && bmp.bmHeight > 0
                {
                    let width = bmp.bmWidth;
                    let height = bmp.bmHeight;
                    let hdc_screen = GetDC(None);
                    let hdc_mem = CreateCompatibleDC(Some(hdc_screen));

                    let mut bmi = BITMAPINFO::default();
                    bmi.bmiHeader = BITMAPINFOHEADER {
                        biSize: std::mem::size_of::<BITMAPINFOHEADER>() as u32,
                        biWidth: width,
                        biHeight: height,
                        biPlanes: 1,
                        biBitCount: 32,
                        biCompression: BI_RGB.0,
                        ..Default::default()
                    };

                    let pixel_bytes_len = (width * height * 4) as usize;
                    let mut pixels = vec![0u8; pixel_bytes_len];
                    let lines = GetDIBits(
                        hdc_mem,
                        hbm,
                        0,
                        height as u32,
                        Some(pixels.as_mut_ptr().cast()),
                        &mut bmi,
                        DIB_RGB_COLORS,
                    );

                    let _ = DeleteDC(hdc_mem);
                    let _ = ReleaseDC(None, hdc_screen);

                    if lines > 0 {
                        let file_size = 14 + 40 + pixel_bytes_len as u32;
                        let mut bmp_file = Vec::with_capacity(file_size as usize);
                        // BITMAPFILEHEADER (14 bytes)
                        bmp_file.extend_from_slice(b"BM");
                        bmp_file.extend_from_slice(&file_size.to_le_bytes());
                        bmp_file.extend_from_slice(&0u16.to_le_bytes());
                        bmp_file.extend_from_slice(&0u16.to_le_bytes());
                        bmp_file.extend_from_slice(&54u32.to_le_bytes());
                        // BITMAPINFOHEADER (40 bytes)
                        bmp_file.extend_from_slice(&40u32.to_le_bytes());
                        bmp_file.extend_from_slice(&width.to_le_bytes());
                        bmp_file.extend_from_slice(&height.to_le_bytes());
                        bmp_file.extend_from_slice(&1u16.to_le_bytes());
                        bmp_file.extend_from_slice(&32u16.to_le_bytes());
                        bmp_file.extend_from_slice(&0u32.to_le_bytes());
                        bmp_file.extend_from_slice(&(pixel_bytes_len as u32).to_le_bytes());
                        bmp_file.extend_from_slice(&0i32.to_le_bytes());
                        bmp_file.extend_from_slice(&0i32.to_le_bytes());
                        bmp_file.extend_from_slice(&0u32.to_le_bytes());
                        bmp_file.extend_from_slice(&0u32.to_le_bytes());
                        bmp_file.extend_from_slice(&pixels);

                        result_url = Some(format!("data:image/bmp;base64,{}", base64_encode(&bmp_file)));
                    }
                }

                if !icon_info.hbmColor.is_invalid() {
                    let _ = DeleteObject(icon_info.hbmColor.into());
                }
                if !icon_info.hbmMask.is_invalid() {
                    let _ = DeleteObject(icon_info.hbmMask.into());
                }
            }
            let _ = DestroyIcon(hicon);
            result_url
        }
    };

    if let Ok(mut guard) = cache.lock() {
        guard.insert(exe_path.to_string(), extracted.clone());
    }
    extracted
}

/// Walk up the parent process chain for a `msedgewebview2.exe` process to find the
/// host application PID (e.g., WhatsApp, Teams, etc.).
#[cfg(windows)]
fn resolve_webview2_host_pid(pid: u32) -> Option<u32> {
    unsafe {
        let snapshot = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0).ok()?;
        struct SnapshotGuard(HANDLE);
        impl Drop for SnapshotGuard {
            fn drop(&mut self) {
                unsafe {
                    let _ = CloseHandle(self.0);
                }
            }
        }
        let _guard = SnapshotGuard(snapshot);

        let mut entry = PROCESSENTRY32W {
            dwSize: std::mem::size_of::<PROCESSENTRY32W>() as u32,
            ..Default::default()
        };

        let mut processes: HashMap<u32, (u32, String)> = HashMap::new();
        if Process32FirstW(snapshot, &mut entry).is_ok() {
            loop {
                let len = entry
                    .szExeFile
                    .iter()
                    .position(|&c| c == 0)
                    .unwrap_or(entry.szExeFile.len());
                let exe_name = String::from_utf16_lossy(&entry.szExeFile[..len]).to_lowercase();
                processes.insert(entry.th32ProcessID, (entry.th32ParentProcessID, exe_name));

                if Process32NextW(snapshot, &mut entry).is_err() {
                    break;
                }
            }
        }

        let mut curr = pid;
        for _ in 0..16 {
            let &(parent_pid, _) = processes.get(&curr)?;
            if parent_pid == 0 || parent_pid == curr {
                return None;
            }
            let (_, parent_exe) = processes.get(&parent_pid)?;
            if parent_exe != "msedgewebview2.exe" {
                return Some(parent_pid);
            }
            curr = parent_pid;
        }
        None
    }
}

#[cfg(windows)]
fn get_process_info(pid: u32) -> (String, String, Option<String>) {
    get_process_info_inner(pid, 0)
}

#[cfg(windows)]
fn get_process_info_inner(pid: u32, depth: u8) -> (String, String, Option<String>) {
    if pid == 0 {
        return ("System Audio".to_string(), "System".to_string(), None);
    }

    unsafe {
        let handle = match OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid) {
            Ok(h) => h,
            Err(_) => {
                let default_name = format!("Process ({})", pid);
                return (default_name.clone(), default_name, None);
            }
        };

        struct HandleGuard(HANDLE);
        impl Drop for HandleGuard {
            fn drop(&mut self) {
                unsafe {
                    let _ = CloseHandle(self.0);
                }
            }
        }
        let _guard = HandleGuard(handle);

        let mut buffer = vec![0u16; 1024];
        let mut size = buffer.len() as u32;

        if QueryFullProcessImageNameW(handle, PROCESS_NAME_FORMAT(0), PWSTR(buffer.as_mut_ptr()), &mut size).is_ok() {
            buffer.truncate(size as usize);
            if let Ok(full_path) = String::from_utf16(&buffer) {
                let std_path = std::path::Path::new(&full_path);
                let file_name = std_path
                    .file_name()
                    .and_then(|n| n.to_str())
                    .unwrap_or("Unknown App")
                    .to_string();
                let stem = std_path
                    .file_stem()
                    .and_then(|n| n.to_str())
                    .unwrap_or(&file_name)
                    .to_string();

                // If this audio session belongs to a WebView2 subprocess, resolve its host app
                // (e.g. WhatsApp, Teams) so it displays the host app's name and icon.
                if depth == 0 && stem.eq_ignore_ascii_case("msedgewebview2") {
                    if let Some(host_pid) = resolve_webview2_host_pid(pid) {
                        return get_process_info_inner(host_pid, depth + 1);
                    }
                }

                let icon = get_uwp_package_icon(handle)
                    .or_else(|| extract_exe_icon_data_url(&full_path));

                // 1. Check known friendly name map (highest fidelity for popular apps like WhatsApp, Edge, Spotify)
                if let Some(known) = get_known_app_name(&stem) {
                    return (known.to_string(), file_name, icon);
                }

                // 2. Check UWP / MSIX package manifest for Windows Store apps (WhatsApp, Spotify Store, etc.)
                if let Some(uwp_name) = get_uwp_package_display_name(handle) {
                    return (uwp_name, file_name, icon);
                }

                // 3. Query executable FileDescription or ProductName embedded version resource
                if let Some(desc) = get_file_description(&full_path) {
                    return (desc, file_name, icon);
                }

                return (stem, file_name, icon);
            }
        }

        let fallback = format!("Process ({})", pid);
        (fallback.clone(), fallback, None)
    }
}

#[cfg(windows)]
pub fn list_sessions() -> Result<Vec<AppSession>, String> {
    unsafe {
        let _ = CoInitializeEx(None, COINIT_MULTITHREADED);

        let enumerator: IMMDeviceEnumerator =
            CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)
                .map_err(|e| format!("Failed to create MMDeviceEnumerator: {:?}", e))?;

        // Enumerate all active render devices so we don't miss sessions routed to secondary devices
        let collection: IMMDeviceCollection = enumerator
            .EnumAudioEndpoints(eRender, DEVICE_STATE(DEVICE_STATE_ACTIVE.0))
            .map_err(|e| format!("Failed to enumerate render endpoints: {:?}", e))?;

        let device_count = collection
            .GetCount()
            .map_err(|e| format!("Failed to get device count: {:?}", e))?;

        let mut sessions_map: std::collections::HashMap<u32, AppSession> =
            std::collections::HashMap::new();

        for d in 0..device_count {
            let device: IMMDevice = match collection.Item(d) {
                Ok(dev) => dev,
                Err(_) => continue,
            };

            let device_id = device
                .GetId()
                .ok()
                .map(|pwstr| {
                    let s = pwstr.to_string().unwrap_or_default();
                    CoTaskMemFree(Some(pwstr.as_ptr().cast()));
                    s
                })
                .unwrap_or_default();

            // Activate IAudioSessionManager2 on this endpoint
            let session_manager: IAudioSessionManager2 = match device.Activate(CLSCTX_ALL, None) {
                Ok(mgr) => mgr,
                Err(_) => continue,
            };

            let session_enum: IAudioSessionEnumerator = match session_manager.GetSessionEnumerator() {
                Ok(se) => se,
                Err(_) => continue,
            };

            let session_count = session_enum.GetCount().unwrap_or(0);

            for s in 0..session_count {
                let session_control: IAudioSessionControl = match session_enum.GetSession(s) {
                    Ok(sc) => sc,
                    Err(_) => continue,
                };

                let session_control2: IAudioSessionControl2 = match session_control.cast() {
                    Ok(sc2) => sc2,
                    Err(_) => continue,
                };

                let pid = session_control2.GetProcessId().unwrap_or(0);

                // PID 0 = Windows kernel audio mixer (System Sounds).
                // SetPersistedDefaultAudioEndpoint rejects PID 0 with E_INVALIDARG (0x80070057).
                // System sounds always follow the global default device — they cannot be per-app routed.
                if pid == 0 {
                    continue;
                }

                let state_enum = session_control.GetState().unwrap_or(AudioSessionStateExpired);
                let state_str = if state_enum == AudioSessionStateActive {
                    "Active"
                } else if state_enum == AudioSessionStateExpired {
                    "Expired"
                } else {
                    "Inactive"
                };

                // Query volume & mute status
                let (volume, is_muted) = if let Ok(vol_ctl) = session_control.cast::<ISimpleAudioVolume>() {
                    let vol = vol_ctl.GetMasterVolume().unwrap_or(1.0);
                    let muted = vol_ctl.GetMute().unwrap_or(false.into()).as_bool();
                    (vol, muted)
                } else {
                    (1.0, false)
                };

                let (app_name, process_name, icon) = get_process_info(pid);

                // Prefer the persisted per-app routing device; fall back to the enumeration device
                let resolved_device_id = get_persisted_device_for_pid(pid)
                    .unwrap_or_else(|| device_id.clone());

                // Add or update session (prefer Active state if session exists on multiple devices)
                let entry = AppSession {
                    pid,
                    app_name,
                    process_name,
                    icon,
                    volume,
                    is_muted,
                    current_device_id: Some(resolved_device_id),
                    state: state_str.to_string(),
                };

                if let Some(existing) = sessions_map.get_mut(&pid) {
                    if existing.state != "Active" && state_str == "Active" {
                        *existing = entry;
                    }
                } else {
                    sessions_map.insert(pid, entry);
                }
            }
        }

        CoUninitialize();

        // Deduplicate sessions that belong to the same application (e.g. WhatsApp.Root.exe + its WebView2 subprocess)
        // Prefer Active sessions over Inactive/Expired ones.
        let mut by_app: HashMap<String, AppSession> = HashMap::new();
        for session in sessions_map.into_values() {
            let key = session.app_name.to_lowercase();
            if let Some(existing) = by_app.get_mut(&key) {
                if existing.state != "Active" && session.state == "Active" {
                    *existing = session;
                }
            } else {
                by_app.insert(key, session);
            }
        }

        let mut result: Vec<AppSession> = by_app.into_values().collect();
        // Sort active applications first, then by app name
        result.sort_by(|a, b| {
            let state_order_a = if a.state == "Active" { 0 } else { 1 };
            let state_order_b = if b.state == "Active" { 0 } else { 1 };
            state_order_a
                .cmp(&state_order_b)
                .then_with(|| a.app_name.to_lowercase().cmp(&b.app_name.to_lowercase()))
        });

        Ok(result)
    }
}

#[cfg(windows)]
pub fn set_session_volume(pid: u32, volume: f32) -> Result<(), String> {
    unsafe {
        let _ = CoInitializeEx(None, COINIT_MULTITHREADED);

        let enumerator: IMMDeviceEnumerator =
            CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)
                .map_err(|e| format!("Failed to create MMDeviceEnumerator: {:?}", e))?;

        let collection: IMMDeviceCollection = enumerator
            .EnumAudioEndpoints(eRender, DEVICE_STATE(DEVICE_STATE_ACTIVE.0))
            .map_err(|e| format!("Failed to enumerate endpoints: {:?}", e))?;

        let count = collection.GetCount().unwrap_or(0);

        for i in 0..count {
            if let Ok(device) = collection.Item(i) {
                if let Ok(manager) = device.Activate::<IAudioSessionManager2>(CLSCTX_ALL, None) {
                    if let Ok(session_enum) = manager.GetSessionEnumerator() {
                        let session_count = session_enum.GetCount().unwrap_or(0);
                        for s in 0..session_count {
                            if let Ok(session) = session_enum.GetSession(s) {
                                if let Ok(sc2) = session.cast::<IAudioSessionControl2>() {
                                    if sc2.GetProcessId().unwrap_or(0) == pid {
                                        if let Ok(vol_ctl) = session.cast::<ISimpleAudioVolume>() {
                                            let _ = vol_ctl.SetMasterVolume(volume, std::ptr::null());
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        CoUninitialize();
        Ok(())
    }
}

#[cfg(windows)]
pub fn set_session_mute(pid: u32, mute: bool) -> Result<(), String> {
    unsafe {
        let _ = CoInitializeEx(None, COINIT_MULTITHREADED);

        let enumerator: IMMDeviceEnumerator =
            CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)
                .map_err(|e| format!("Failed to create MMDeviceEnumerator: {:?}", e))?;

        let collection: IMMDeviceCollection = enumerator
            .EnumAudioEndpoints(eRender, DEVICE_STATE(DEVICE_STATE_ACTIVE.0))
            .map_err(|e| format!("Failed to enumerate endpoints: {:?}", e))?;

        let count = collection.GetCount().unwrap_or(0);

        for i in 0..count {
            if let Ok(device) = collection.Item(i) {
                if let Ok(manager) = device.Activate::<IAudioSessionManager2>(CLSCTX_ALL, None) {
                    if let Ok(session_enum) = manager.GetSessionEnumerator() {
                        let session_count = session_enum.GetCount().unwrap_or(0);
                        for s in 0..session_count {
                            if let Ok(session) = session_enum.GetSession(s) {
                                if let Ok(sc2) = session.cast::<IAudioSessionControl2>() {
                                    if sc2.GetProcessId().unwrap_or(0) == pid {
                                        if let Ok(vol_ctl) = session.cast::<ISimpleAudioVolume>() {
                                            let _ = vol_ctl.SetMute(mute, std::ptr::null());
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        CoUninitialize();
        Ok(())
    }
}

#[cfg(not(windows))]
pub fn list_sessions() -> Result<Vec<AppSession>, String> {
    Err("Audio session management is only supported on Windows".to_string())
}

#[cfg(not(windows))]
pub fn set_session_volume(_pid: u32, _volume: f32) -> Result<(), String> {
    Err("Audio session volume is only supported on Windows".to_string())
}

#[cfg(not(windows))]
pub fn set_session_mute(_pid: u32, _mute: bool) -> Result<(), String> {
    Err("Audio session mute is only supported on Windows".to_string())
}
