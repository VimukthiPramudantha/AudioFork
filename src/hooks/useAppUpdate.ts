import { useState, useEffect, useCallback, useRef } from "react";
import { check, type Update } from "@tauri-apps/plugin-updater";
import { relaunch } from "@tauri-apps/plugin-process";
import { getVersion } from "@tauri-apps/api/app";
import { showToast } from "./useAudioData";

const STARTUP_CHECK_DELAY_MS = 3000;
const PERIODIC_CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000; // 6 hours

export type UpdaterStatus =
  | "idle"
  | "checking"
  | "available"
  | "up-to-date"
  | "downloading"
  | "installing"
  | "error";

export interface UpdaterProgress {
  downloaded: number;
  total: number;
  percent: number;
}

export function useAppUpdate() {
  const [currentVersion, setCurrentVersion] = useState<string | null>(null);
  const [status, setStatus] = useState<UpdaterStatus>("idle");
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [latestVersion, setLatestVersion] = useState<string | null>(null);
  const [progress, setProgress] = useState<UpdaterProgress>({
    downloaded: 0,
    total: 0,
    percent: 0,
  });
  const [error, setError] = useState<string | null>(null);
  const pendingUpdateRef = useRef<Update | null>(null);
  const checkingRef = useRef(false);

  const isUpdating = status === "downloading" || status === "installing";

  useEffect(() => {
    getVersion()
      .then((ver) => {
        if (ver) setCurrentVersion(ver.replace(/^v/i, ""));
      })
      .catch(() => {});
  }, []);

  const checkForUpdates = useCallback(async (manual = false): Promise<boolean> => {
    if (checkingRef.current) return false;
    checkingRef.current = true;
    setStatus("checking");
    setError(null);

    try {
      const update = await check();
      if (!update) {
        pendingUpdateRef.current = null;
        setUpdateAvailable(false);
        setLatestVersion(null);
        setStatus(manual ? "up-to-date" : "idle");
        return false;
      }

      pendingUpdateRef.current = update;
      setLatestVersion(update.version.replace(/^v/i, ""));
      setUpdateAvailable(true);
      setStatus("available");
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (manual) {
        setError(msg);
        setStatus("error");
        showToast(`Update check failed: ${msg}`, false);
      } else {
        setStatus("idle");
      }
      return false;
    } finally {
      checkingRef.current = false;
    }
  }, []);

  useEffect(() => {
    const startupTimer = setTimeout(() => {
      void checkForUpdates(false);
    }, STARTUP_CHECK_DELAY_MS);

    const periodicTimer = setInterval(() => {
      void checkForUpdates(false);
    }, PERIODIC_CHECK_INTERVAL_MS);

    return () => {
      clearTimeout(startupTimer);
      clearInterval(periodicTimer);
    };
  }, [checkForUpdates]);

  const installUpdate = useCallback(async () => {
    const update = pendingUpdateRef.current;
    if (!update || isUpdating) return;

    setError(null);
    setStatus("downloading");
    setProgress({ downloaded: 0, total: 0, percent: 0 });
    showToast(`Downloading v${latestVersion}...`);

    let downloadedBytes = 0;
    let totalBytes = 0;

    try {
      await update.downloadAndInstall((event) => {
        if (event.event === "Started") {
          totalBytes = event.data.contentLength ?? 0;
          setProgress({ downloaded: 0, total: totalBytes, percent: 0 });
        } else if (event.event === "Progress") {
          downloadedBytes += event.data.chunkLength;
          const percent =
            totalBytes > 0
              ? Math.min(100, Math.round((downloadedBytes / totalBytes) * 100))
              : 0;
          setProgress({ downloaded: downloadedBytes, total: totalBytes, percent });
        } else if (event.event === "Finished") {
          setProgress({ downloaded: totalBytes, total: totalBytes, percent: 100 });
          setStatus("installing");
        }
      });

      setStatus("installing");
      showToast(`Installed v${latestVersion}. Restarting...`);
      await relaunch();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(msg);
      setStatus("error");
      showToast(`Update failed: ${msg}`, false);
    }
  }, [isUpdating, latestVersion]);

  return {
    currentVersion,
    status,
    progress,
    error,
    updateAvailable,
    latestVersion,
    isUpdating,
    checkForUpdates,
    installUpdate,
  };
}
