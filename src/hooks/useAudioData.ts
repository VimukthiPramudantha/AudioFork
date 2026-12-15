import { useState, useEffect, useCallback, useMemo } from "react";
import toast from "react-hot-toast";
import { AudioDevice, AppSession } from "../types/audio";
import {
  getAudioDevices,
  setDefaultAudioDevice,
  setDeviceVolume,
  setDeviceMute,
  getAppSessions,
  routeAppToDevice,
  setAppVolume,
  setAppMute,
} from "../services/audioApi";

export function showToast(msg: string, ok = true) {
  if (ok) {
    toast.success(msg, { position: "bottom-center" });
  } else {
    toast.error(msg, { position: "bottom-center" });
  }
}

export function useAudioData(showAllDevices: boolean, searchQuery: string) {
  const [devices, setDevices] = useState<AudioDevice[]>([]);
  const [sessions, setSessions] = useState<AppSession[]>([]);
  const [loading, setLoading] = useState(false);
  const [routedOverrides, setRoutedOverrides] = useState<Record<number, string>>({});
  const [pollLatencyMs, setPollLatencyMs] = useState<number>(0);
  const [removedDeviceIds, setRemovedDeviceIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem("audiofork-removed-devices") || "[]");
    } catch {
      return [];
    }
  });

  const refreshAudioData = useCallback(async () => {
    setLoading(true);
    const t0 = performance.now();
    try {
      const [fetchedDevices, fetchedSessions] = await Promise.all([
        getAudioDevices(),
        getAppSessions(),
      ]);
      setPollLatencyMs(Math.round(performance.now() - t0));
      setDevices((prev) =>
        JSON.stringify(prev) === JSON.stringify(fetchedDevices) ? prev : fetchedDevices
      );
      setSessions((prev) =>
        JSON.stringify(prev) === JSON.stringify(fetchedSessions) ? prev : fetchedSessions
      );
    } catch (err) {
      console.error("Error refreshing audio data:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAudioData();
    const poll = async () => {
      if (document.hidden) return;
      const t0 = performance.now();
      try {
        const [fetchedDevices, fetchedSessions] = await Promise.all([
          getAudioDevices(),
          getAppSessions(),
        ]);
        setPollLatencyMs(Math.round(performance.now() - t0));
        setDevices((prev) =>
          JSON.stringify(prev) === JSON.stringify(fetchedDevices) ? prev : fetchedDevices
        );
        setSessions((prev) =>
          JSON.stringify(prev) === JSON.stringify(fetchedSessions) ? prev : fetchedSessions
        );
      } catch (err) {
        console.error("Auto-refresh failed:", err);
      }
    };
    const interval = setInterval(poll, 2000);
    const onVisibilityChange = () => {
      if (!document.hidden) poll();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [refreshAudioData]);

  const handleSetDefault = async (deviceId: string) => {
    try {
      setLoading(true);
      await setDefaultAudioDevice(deviceId);
      await refreshAudioData();
      showToast("Default device updated ");
    } catch (err) {
      showToast("Failed to set default device", false);
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleDeviceVolumeChange = async (deviceId: string, volume: number) => {
    try {
      await setDeviceVolume(deviceId, volume);
      setDevices((prev) => prev.map((d) => (d.id === deviceId ? { ...d, volume } : d)));
    } catch (err) {
      console.error(`Failed to set volume for device ${deviceId}:`, err);
    }
  };

  const handleDeviceToggleMute = async (deviceId: string, currentMuted: boolean) => {
    try {
      const newMute = !currentMuted;
      await setDeviceMute(deviceId, newMute);
      setDevices((prev) =>
        prev.map((d) => (d.id === deviceId ? { ...d, isMuted: newMute } : d))
      );
    } catch (err) {
      console.error(`Failed to toggle mute for device ${deviceId}:`, err);
    }
  };

  const handleRemoveDevice = (deviceId: string) => {
    setRemovedDeviceIds((prev) => {
      const next = prev.includes(deviceId) ? prev : [...prev, deviceId];
      localStorage.setItem("audiofork-removed-devices", JSON.stringify(next));
      return next;
    });
    showToast("Offline device removed ");
  };

  const handleRoute = async (pid: number, deviceId: string) => {
    if (pid === 0) {
      showToast("System Sounds (PID 0) cannot be routed per-app", false);
      return;
    }
    setRoutedOverrides((prev) => ({ ...prev, [pid]: deviceId }));
    setSessions((prev) =>
      prev.map((s) => (s.pid === pid ? { ...s, currentDeviceId: deviceId } : s))
    );
    try {
      await routeAppToDevice(pid, deviceId);
      showToast("Audio routed successfully ");
      await refreshAudioData();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      showToast(`Routing failed: ${msg}`, false);
      setRoutedOverrides((prev) => {
        const next = { ...prev };
        delete next[pid];
        return next;
      });
      await refreshAudioData();
    }
  };

  const handleVolumeChange = async (pid: number, volume: number) => {
    try {
      await setAppVolume(pid, volume);
      setSessions((prev) => prev.map((s) => (s.pid === pid ? { ...s, volume } : s)));
    } catch (err) {
      console.error(`Failed to set volume for PID ${pid}:`, err);
    }
  };

  const handleToggleMute = async (pid: number, currentMuted: boolean) => {
    try {
      const newMute = !currentMuted;
      await setAppMute(pid, newMute);
      setSessions((prev) =>
        prev.map((s) => (s.pid === pid ? { ...s, isMuted: newMute } : s))
      );
    } catch (err) {
      console.error(`Failed to toggle mute for PID ${pid}:`, err);
    }
  };

  const q = searchQuery.trim().toLowerCase();

  const filteredDevices = useMemo(
    () =>
      (showAllDevices ? devices : devices.filter((d) => d.state === "Active"))
        .filter((d) => !removedDeviceIds.includes(d.id))
        .filter((d) => !q || d.name.toLowerCase().includes(q)),
    [devices, showAllDevices, removedDeviceIds, q]
  );

  const renderDevices = useMemo(
    () => filteredDevices.filter((d) => d.deviceType === "render"),
    [filteredDevices]
  );
  const captureDevices = useMemo(
    () => filteredDevices.filter((d) => d.deviceType === "capture"),
    [filteredDevices]
  );

  const effectiveSessions = useMemo(
    () =>
      sessions
        .filter((s) => s.pid !== 0)
        .filter(
          (s) =>
            !s.appName.toLowerCase().includes("audiofork") &&
            !s.processName.toLowerCase().includes("audiofork")
        )
        .filter(
          (s) =>
            !q ||
            s.appName.toLowerCase().includes(q) ||
            s.processName.toLowerCase().includes(q)
        )
        .map((s) =>
          routedOverrides[s.pid] ? { ...s, currentDeviceId: routedOverrides[s.pid] } : s
        ),
    [sessions, routedOverrides, q]
  );

  const counts = useMemo(
    () => ({
      all: filteredDevices.length,
      sounds: renderDevices.length,
      mic: captureDevices.length,
      apps: effectiveSessions.length,
    }),
    [filteredDevices, renderDevices, captureDevices, effectiveSessions]
  );

  const defaultPlaybackDevice = useMemo(
    () => devices.find((d) => d.isDefault && d.deviceType === "render"),
    [devices]
  );

  const handleMuteAll = async (mute: boolean) => {
    try {
      await Promise.all(effectiveSessions.map((s) => setAppMute(s.pid, mute)));
      setSessions((prev) =>
        prev.map((s) =>
          effectiveSessions.some((es) => es.pid === s.pid) ? { ...s, isMuted: mute } : s
        )
      );
      showToast(mute ? "All apps muted" : "All apps unmuted");
    } catch (err) {
      console.error("Failed to mute/unmute all apps:", err);
      showToast("Failed to update mute state", false);
    }
  };

  const handleResetAllLinks = useCallback(async () => {
    if (!defaultPlaybackDevice) {
      showToast("No default playback device found", false);
      return;
    }
    const toReset = effectiveSessions.filter(
      (s) => s.currentDeviceId && s.currentDeviceId !== defaultPlaybackDevice.id
    );
    setRoutedOverrides({});
    if (toReset.length === 0) {
      showToast("All apps are already on the default device");
      return;
    }
    try {
      await Promise.all(toReset.map((s) => routeAppToDevice(s.pid, defaultPlaybackDevice.id)));
      showToast(`Reset ${toReset.length} app(s) to default `);
      await refreshAudioData();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      showToast(`Reset failed: ${msg}`, false);
    }
  }, [defaultPlaybackDevice, effectiveSessions, refreshAudioData]);

  return {
    loading,
    pollLatencyMs,
    filteredDevices,
    renderDevices,
    captureDevices,
    effectiveSessions,
    counts,
    refreshAudioData,
    handleSetDefault,
    handleDeviceVolumeChange,
    handleDeviceToggleMute,
    handleRemoveDevice,
    handleRoute,
    handleVolumeChange,
    handleToggleMute,
    handleMuteAll,
    handleResetAllLinks,
  };
}
