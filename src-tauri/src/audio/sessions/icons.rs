use windows::core::{PCWSTR, PWSTR};
use windows::Win32::Foundation::HANDLE;
use windows::Win32::Graphics::Gdi::{
    CreateCompatibleDC, DeleteDC, DeleteObject, GetDC, GetDIBits, GetObjectW, ReleaseDC,
    BITMAP, BITMAPINFO, BITMAPINFOHEADER, BI_RGB, DIB_RGB_COLORS,
};
use windows::Win32::Storage::Packaging::Appx::{GetPackageFullName, GetPackagePathByFullName};
use windows::Win32::UI::Controls::{IImageList, ILD_TRANSPARENT};
use windows::Win32::UI::Shell::{
    SHGetFileInfoW, SHGetImageList, SHFILEINFOW, SHGFI_ICON, SHGFI_LARGEICON, SHGFI_SYSICONINDEX,
    SHIL_JUMBO,
};
use windows::Win32::UI::WindowsAndMessaging::{DestroyIcon, GetIconInfo, ICONINFO};
use std::collections::HashMap;
use std::sync::{Mutex, OnceLock};
#[cfg(windows)]
pub(super) fn get_uwp_package_icon(handle: HANDLE) -> Option<String> {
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
pub(super) fn extract_exe_icon_data_url(exe_path: &str) -> Option<String> {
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
