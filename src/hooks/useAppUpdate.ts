import { useState, useEffect, useCallback, useRef } from "react";
import { check, type Update } from "@tauri-apps/plugin-updater";
import { relaunch } from "@tauri-apps/plugin-process";
import { showToast } from "./useAudioData";

export function useAppUpdate() {
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [latestVersion, setLatestVersion] = useState<string | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const pendingUpdateRef = useRef<Update | null>(null);

  const checkForUpdates = useCallback(async () => {
    try {
      const update = await check();
      if (!update) return;

      pendingUpdateRef.current = update;
      setLatestVersion(update.version.replace(/^v/i, ""));
      setUpdateAvailable(true);
    } catch {
      // Updater endpoint/pubkey may not be configured in dev
    }
  }, []);

  useEffect(() => {
    checkForUpdates();
  }, [checkForUpdates]);

  const installUpdate = useCallback(async () => {
    const update = pendingUpdateRef.current;
    if (!update || isUpdating) return;

    setIsUpdating(true);
    showToast(`Downloading v${latestVersion}...`);
    try {
      await update.downloadAndInstall();
      showToast(`Installed v${latestVersion}. Restarting...`);
      await relaunch();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      showToast(`Update failed: ${msg}`, false);
      setIsUpdating(false);
    }
  }, [isUpdating, latestVersion]);

  return {
    updateAvailable,
    latestVersion,
    isUpdating,
    installUpdate,
  };
}
