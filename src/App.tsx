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
import { DeviceOrbitNode } from "./components/DeviceOrbitNode";
import { UnassignedAppsTray } from "./components/UnassignedAppsTray";
import { MenuBar } from "./components/ui/bottom-menu";
import { getAudioMenuItems, NavTab } from "./components/ui/audio-menu-items";

function App() {
  const [devices, setDevices] = useState<AudioDevice[]>([]);
  const [sessions, setSessions] = useState<AppSession[]>([]);
  const [loading, setLoading] = useState(false);
  const [showAllDevices, setShowAllDevices] = useState(false);
  const [activeTab, setActiveTab] = useState<NavTab>("all");
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);
  const [draggingSession, setDraggingSession] = useState<AppSession | null>(null);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [hoveredDeviceId, setHoveredDeviceId] = useState<string | null>(null);
  const [hoveredTray, setHoveredTray] = useState(false);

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

  const handleStartAppDrag = useCallback((session: AppSession, clientX: number, clientY: number) => {
    setDraggingSession(session);
    setDragPos({ x: clientX, y: clientY });
  }, []);

  useEffect(() => {
    if (!draggingSession) return;

    const findDropTarget = (x: number, y: number) => {
      const els = document.elementsFromPoint(x, y);
      for (const el of els) {
        const deviceEl = (el as HTMLElement).closest?.("[data-drop-device-id]") as HTMLElement | null;
        if (deviceEl) {
          return { type: "device" as const, id: deviceEl.dataset.dropDeviceId! };
        }
        const trayEl = (el as HTMLElement).closest?.("[data-drop-tray='true']") as HTMLElement | null;
        if (trayEl) {
          return { type: "tray" as const };
        }
      }
      return null;
    };

    const onPointerMove = (e: PointerEvent) => {
      setDragPos({ x: e.clientX, y: e.clientY });
      const target = findDropTarget(e.clientX, e.clientY);
      setHoveredDeviceId(target?.type === "device" ? target.id : null);
      setHoveredTray(target?.type === "tray");
    };

    const onPointerUp = (e: PointerEvent) => {
      const target = findDropTarget(e.clientX, e.clientY);
      if (target?.type === "device") {
        handleRoute(draggingSession.pid, target.id);
      } else if (target?.type === "tray" && defaultPlaybackDevice) {
        handleRoute(draggingSession.pid, defaultPlaybackDevice.id);
      }
      setDraggingSession(null);
      setDragPos(null);
      setHoveredDeviceId(null);
      setHoveredTray(false);
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };
  }, [draggingSession, defaultPlaybackDevice]);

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
    // Optimistically move the app bubble to the target device orbit immediately
    setSessions((prev) =>
      prev.map((s) => (s.pid === pid ? { ...s, currentDeviceId: deviceId } : s))
    );
    try {
      await routeAppToDevice(pid, deviceId);
      showToast("Audio routed successfully ✓");
      await refreshAudioData();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      showToast(`Routing failed: ${msg}`, false);
      console.error(`Failed to route PID ${pid} to device ${deviceId}:`, err);
      await refreshAudioData();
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

  const ORBIT_COLORS = ["#0096c7", "#6366f1", "#d97706", "#10b981", "#0284c7", "#8b5cf6"];

  const defaultPlaybackDevice = useMemo(
    () => devices.find((d) => d.isDefault && d.deviceType === "render"),
    [devices]
  );

  const displayedDevices = useMemo(() => {
    if (activeTab === "sounds") {
      return activeFilteredDevices.filter((d) => d.deviceType === "render");
    }
    if (activeTab === "mic") {
      return activeFilteredDevices.filter((d) => d.deviceType === "capture");
    }
    return activeFilteredDevices;
  }, [activeFilteredDevices, activeTab]);

  // Apps assigned to a specific non-default device orbit around that device;
  // apps without a currentDeviceId or routed to the default device appear in the bottom Unassigned/Default Bus tray
  const unassignedSessions = useMemo(() => {
    const displayedIds = new Set(displayedDevices.map((d) => d.id));
    return sessions.filter((s) => {
      if (!s.currentDeviceId) return true;
      if (!displayedIds.has(s.currentDeviceId)) return true;
      if (defaultPlaybackDevice && s.currentDeviceId === defaultPlaybackDevice.id) return true;
      return false;
    });
  }, [sessions, displayedDevices, defaultPlaybackDevice]);

  const handleStartAppDrag = useCallback((session: AppSession, clientX: number, clientY: number) => {
    setDraggingSession(session);
    setDragPos({ x: clientX, y: clientY });
  }, []);

  useEffect(() => {
    if (!draggingSession) return;

    const findDropTarget = (x: number, y: number) => {
      const els = document.elementsFromPoint(x, y);
      for (const el of els) {
        const deviceEl = (el as HTMLElement).closest?.("[data-drop-device-id]") as HTMLElement | null;
        if (deviceEl) {
          return { type: "device" as const, id: deviceEl.dataset.dropDeviceId! };
        }
        const trayEl = (el as HTMLElement).closest?.("[data-drop-tray='true']") as HTMLElement | null;
        if (trayEl) {
          return { type: "tray" as const };
        }
      }
      return null;
    };

    const onPointerMove = (e: PointerEvent) => {
      setDragPos({ x: e.clientX, y: e.clientY });
      const target = findDropTarget(e.clientX, e.clientY);
      setHoveredDeviceId(target?.type === "device" ? target.id : null);
      setHoveredTray(target?.type === "tray");
    };

    const onPointerUp = (e: PointerEvent) => {
      const target = findDropTarget(e.clientX, e.clientY);
      if (target?.type === "device") {
        handleRoute(draggingSession.pid, target.id);
      } else if (target?.type === "tray" && defaultPlaybackDevice) {
        handleRoute(draggingSession.pid, defaultPlaybackDevice.id);
      }
      setDraggingSession(null);
      setDragPos(null);
      setHoveredDeviceId(null);
      setHoveredTray(false);
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };
  }, [draggingSession, defaultPlaybackDevice]);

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

      <main className="content orbital-workspace">
        {loading && <div className="loading-bar">Updating audio configuration...</div>}

        {activeTab !== "apps" && (
          <>
            <div className="routing-hint-banner">
              <span className="hint-badge">⇅</span>
              <span>
                <strong>Drag &amp; Drop</strong> any application circle into a device orbit to route audio in real-time
              </span>
            </div>

            <section className="devices-orbit-grid" aria-label="Audio Devices">
              {displayedDevices.length === 0 ? (
                <div className="empty-sessions">
                  <p>No audio devices found for this view.</p>
                </div>
              ) : (
                displayedDevices.map((device, idx) => {
                  const accentColor = ORBIT_COLORS[idx % ORBIT_COLORS.length];
                  const assignedToThis = sessions.filter(
                    (s) =>
                      s.currentDeviceId === device.id &&
                      (!defaultPlaybackDevice || device.id !== defaultPlaybackDevice.id)
                  );
                  const handleStartAppDrag = useCallback((session: AppSession, clientX: number, clientY: number) => {
    setDraggingSession(session);
    setDragPos({ x: clientX, y: clientY });
  }, []);

  useEffect(() => {
    if (!draggingSession) return;

    const findDropTarget = (x: number, y: number) => {
      const els = document.elementsFromPoint(x, y);
      for (const el of els) {
        const deviceEl = (el as HTMLElement).closest?.("[data-drop-device-id]") as HTMLElement | null;
        if (deviceEl) {
          return { type: "device" as const, id: deviceEl.dataset.dropDeviceId! };
        }
        const trayEl = (el as HTMLElement).closest?.("[data-drop-tray='true']") as HTMLElement | null;
        if (trayEl) {
          return { type: "tray" as const };
        }
      }
      return null;
    };

    const onPointerMove = (e: PointerEvent) => {
      setDragPos({ x: e.clientX, y: e.clientY });
      const target = findDropTarget(e.clientX, e.clientY);
      setHoveredDeviceId(target?.type === "device" ? target.id : null);
      setHoveredTray(target?.type === "tray");
    };

    const onPointerUp = (e: PointerEvent) => {
      const target = findDropTarget(e.clientX, e.clientY);
      if (target?.type === "device") {
        handleRoute(draggingSession.pid, target.id);
      } else if (target?.type === "tray" && defaultPlaybackDevice) {
        handleRoute(draggingSession.pid, defaultPlaybackDevice.id);
      }
      setDraggingSession(null);
      setDragPos(null);
      setHoveredDeviceId(null);
      setHoveredTray(false);
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };
  }, [draggingSession, defaultPlaybackDevice]);

  return (
                    <DeviceOrbitNode
                      key={device.id}
                      device={device}
                      assignedSessions={assignedToThis}
                      allPlaybackDevices={playbackDevices}
                      accentColor={accentColor}
                      isHoveredDropTarget={hoveredDeviceId === device.id}
                      onSetDefault={handleSetDefault}
                      onDeviceVolumeChange={handleDeviceVolumeChange}
                      onDeviceToggleMute={handleDeviceToggleMute}
                      onRouteApp={handleRoute}
                      onAppVolumeChange={handleVolumeChange}
                      onAppToggleMute={handleToggleMute}
                      onStartAppDrag={handleStartAppDrag}
                    />
                  );
                })
              )}
            </section>
          </>
        )}

        <UnassignedAppsTray
          sessions={activeTab === "apps" ? sessions : unassignedSessions}
          devices={playbackDevices}
          defaultDevice={defaultPlaybackDevice}
          isHoveredDropTarget={hoveredTray}
          onRoute={handleRoute}
          onVolumeChange={handleVolumeChange}
          onToggleMute={handleToggleMute}
          onStartAppDrag={handleStartAppDrag}
        />
      </main>

      {draggingSession && dragPos && (
        <div
          className="drag-ghost-bubble"
          style={{ left: dragPos.x, top: dragPos.y }}
        >
          <span className="drag-ghost-initials">
            {draggingSession.appName
              .split(/[\s.-]+/)
              .filter(Boolean)
              .slice(0, 2)
              .map((w) => w[0]?.toUpperCase() || "")
              .join("") || "AP"}
          </span>
          <span className="drag-ghost-name">{draggingSession.appName}</span>
        </div>
      )}

      {/* Floating Bottom Menu Bar with hover tooltips */}
      <MenuBar
        items={menuItems}
        activeIndex={tabIndexMap[activeTab]}
        onSelect={(_idx, item) => setActiveTab((item.id as NavTab) || "all")}
      />
    </div>
  );
}

export default App;
