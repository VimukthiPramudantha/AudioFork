import { useState, useEffect, useCallback } from "react";
import { getVersion } from "@tauri-apps/api/app";
import { invoke } from "@tauri-apps/api/core";
import { showToast } from "./useAudioData";

const GITHUB_RELEASES_API =
  "https://api.github.com/repos/VimukthiPramudantha/AudioFork/releases/latest";

interface GitHubAsset {
  name: string;
  browser_download_url: string;
}

interface GitHubRelease {
  tag_name: string;
  assets: GitHubAsset[];
}

function parseSemver(v: string): [number, number, number] {
  const clean = v.trim().replace(/^v/i, "").split("-")[0];
  const parts = clean.split(".").map((n) => parseInt(n, 10) || 0);
  return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0];
}

function isNewerVersion(latest: string, current: string): boolean {
  const [lMaj, lMin, lPat] = parseSemver(latest);
  const [cMaj, cMin, cPat] = parseSemver(current);
  if (lMaj !== cMaj) return lMaj > cMaj;
  if (lMin !== cMin) return lMin > cMin;
  return lPat > cPat;
}

export function useAppUpdate() {
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [latestVersion, setLatestVersion] = useState<string | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>("AudioFork-Setup.exe");
  const [isUpdating, setIsUpdating] = useState(false);

  const checkForUpdates = useCallback(async () => {
    try {
      const current = await getVersion();
      const res = await fetch(GITHUB_RELEASES_API, {
        headers: { Accept: "application/vnd.github+json" },
      });
      if (!res.ok) return;

      const release: GitHubRelease = await res.json();
      if (!release.tag_name || !isNewerVersion(release.tag_name, current)) {
        return;
      }

      const exeAsset =
        release.assets.find((a) => /setup.*\.exe$/i.test(a.name)) ??
        release.assets.find((a) => /\.exe$/i.test(a.name));

      if (!exeAsset) return;

      setLatestVersion(release.tag_name.replace(/^v/i, ""));
      setDownloadUrl(exeAsset.browser_download_url);
      setFileName(exeAsset.name);
      setUpdateAvailable(true);
    } catch {
      
    }
  }, []);

  useEffect(() => {
    checkForUpdates();
  }, [checkForUpdates]);

  const installUpdate = useCallback(async () => {
    if (!downloadUrl || isUpdating) return;
    setIsUpdating(true);
    showToast(`Downloading v${latestVersion}...`);
    try {
      await invoke("download_and_run_update", {
        url: downloadUrl,
        fileName,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      showToast(`Update failed: ${msg}`, false);
      setIsUpdating(false);
    }
  }, [downloadUrl, fileName, isUpdating, latestVersion]);

  return {
    updateAvailable,
    latestVersion,
    isUpdating,
    installUpdate,
  };
}
