import { useState, useEffect, useCallback, useMemo } from "react";
import "./App.css";
import { AudioDevice, AppSession } from "./types/audio";
import {
  getAudioDevices,
  setDefaultAudioDevice,
  setDeviceVolume,
  setDeviceMute,
  getAppSessions,
  routeAppToDevice,
  setAppVolume,
  setAppMute,
} from "./services/audioApi";
import { DeviceHeader } from "./components/DeviceHeader";
import { DeviceList } from "./components/DeviceList";
import { AppSessionList } from "./components/AppSessionList";
import { MenuBar } from "./components/ui/bottom-menu";
import { getAudioMenuItems, NavTab } from "./components/ui/audio-menu-items";

function App() {
  const [devices, setDevices] = useState<AudioDevice[]>([]);
  const [sessions, setSessions] = useState<AppSession[]>([]);
  const [loading, setLoading] = useState(false);
  const [showAllDevices, setShowAllDevices] = useState(false);
  const [activeTab, setActiveTab] = useState<NavTab>("all");
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);

  const showToast = (msg: string, ok = true) => {
    setToast({ msg, ok });
    setTimeout(() => setToast(null), 3500);
  };

  const refreshAudioData = useCallback(async () => {
    setLoading(true);
    try {
      const [fetchedDevices, fetchedSessions] = await Promise.all([
        getAudioDevices(),
        getAppSessions(),
      ]);
      setDevices(fetchedDevices);
      setSessions(fetchedSessions);
    } catch (err) {
      console.error("Error refreshing audio data:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAudioData();
    // Auto-refresh devices and sessions every 2 seconds to keep volumes, devices, and sessions live
    const interval = setInterval(async () => {
      try {
        const [fetchedDevices, fetchedSessions] = await Promise.all([
          getAudioDevices(),
          getAppSessions(),
        ]);
        setDevices(fetchedDevices);
        setSessions(fetchedSessions);
      } catch (err) {
        console.error("Auto-refresh audio data failed:", err);
      }
    }, 2000);
    return () => clearInterval(interval);
  }, [refreshAudioData]);

  const handleSetDefault = async (deviceId: string) => {
    try {
      setLoading(true);
      await setDefaultAudioDevice(deviceId);
      await refreshAudioData();
    } catch (err) {
      console.error(`Failed to set default device ${deviceId}:`, err);
    } finally {
      setLoading(false);
    }
  };

  const handleRoute = async (pid: number, deviceId: string) => {
    try {
      await routeAppToDevice(pid, deviceId);
      showToast("Audio routed successfully ✓");
      await refreshAudioData();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      showToast(`Routing failed: ${msg}`, false);
      console.error(`Failed to route PID ${pid} to device ${deviceId}:`, err);
    }
  };

  const handleVolumeChange = async (pid: number, volume: number) => {
    try {
      await setAppVolume(pid, volume);
      setSessions((prev) =>
        prev.map((s) => (s.pid === pid ? { ...s, volume } : s))
      );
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

  const handleDeviceVolumeChange = async (deviceId: string, volume: number) => {
    try {
      await setDeviceVolume(deviceId, volume);
      setDevices((prev) =>
        prev.map((d) => (d.id === deviceId ? { ...d, volume } : d))
      );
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

  const playbackDevices = devices.filter(
    (d) => d.deviceType === "render" && (showAllDevices || d.state === "Active")
  );

  const activeFilteredDevices = showAllDevices
    ? devices
    : devices.filter((d) => d.state === "Active");

  const counts = useMemo(() => {
    return {
      all: activeFilteredDevices.length,
      sounds: activeFilteredDevices.filter((d) => d.deviceType === "render").length,
      mic: activeFilteredDevices.filter((d) => d.deviceType === "capture").length,
      apps: sessions.length,
    };
  }, [activeFilteredDevices, sessions.length]);

  const menuItems = useMemo(
    () => getAudioMenuItems(counts, (tab) => setActiveTab(tab)),
    [counts]
  );

  const tabIndexMap: Record<NavTab, number> = {
    all: 0,
    sounds: 1,
    mic: 2,
    apps: 3,
  };

  return (
    <div className="audio-router-app">
      {toast && (
        <div className={`toast ${toast.ok ? "toast-ok" : "toast-err"}`}>
          {toast.msg}
        </div>
      )}
      <DeviceHeader
        devices={devices}
        onRefresh={refreshAudioData}
        showAllDevices={showAllDevices}
        onToggleShowAll={() => setShowAllDevices((prev) => !prev)}
      />

      <div className="app-layout-with-sidebar">
        <aside className="app-sidebar">
          <div className="sidebar-sticky-wrapper">
            <MenuBar
              items={menuItems}
              activeIndex={tabIndexMap[activeTab]}
              onSelect={(_idx, item) => setActiveTab((item.id as NavTab) || "all")}
              orientation="vertical"
            />
          </div>
        </aside>

        <main className="content">
          {loading && <div className="loading-bar">Updating audio configuration...</div>}

          {(activeTab === "all" || activeTab === "sounds" || activeTab === "mic") && (
            <DeviceList
              devices={devices}
              showAllDevices={showAllDevices}
              filterType={activeTab}
              onSetDefault={handleSetDefault}
              onDeviceVolumeChange={handleDeviceVolumeChange}
              onDeviceToggleMute={handleDeviceToggleMute}
            />
          )}

          {(activeTab === "all" || activeTab === "apps") && (
            <div className="sessions-section">
              <div className="section-header">
                <h2>Applications Using Sound ({sessions.length})</h2>
                <span className="live-tag">● Live monitoring</span>
              </div>
              <AppSessionList
                sessions={sessions}
                devices={playbackDevices}
                onRoute={handleRoute}
                onVolumeChange={handleVolumeChange}
                onToggleMute={handleToggleMute}
              />
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

export default App;
