use super::icons::{extract_exe_icon_data_url, get_uwp_package_icon};
use std::collections::HashMap;
use windows::core::{PCWSTR, PWSTR};
use windows::Win32::Foundation::{CloseHandle, HANDLE};
use windows::Win32::Storage::FileSystem::{GetFileVersionInfoSizeW, GetFileVersionInfoW, VerQueryValueW};
use windows::Win32::Storage::Packaging::Appx::{GetPackageFullName, GetPackagePathByFullName};
use windows::Win32::System::Diagnostics::ToolHelp::{
    CreateToolhelp32Snapshot, Process32FirstW, Process32NextW, PROCESSENTRY32W, TH32CS_SNAPPROCESS,
};
use windows::Win32::System::Threading::{
    OpenProcess, QueryFullProcessImageNameW, PROCESS_NAME_FORMAT,
    PROCESS_QUERY_LIMITED_INFORMATION,
};
use windows::Win32::UI::Shell::SHLoadIndirectString;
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
pub(super) fn get_process_info(pid: u32) -> (String, String, Option<String>) {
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

