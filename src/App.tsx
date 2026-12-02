import { useState, useEffect, useCallback, useMemo, useRef } from "react";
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

// New layout components
import { Sidebar }                from "./components/Sidebar";
import { TopBar }                 from "./components/TopBar";
import { ActiveAppsSection }      from "./components/ActiveAppsSection";
import { OutputEndpointsSection } from "./components/OutputEndpointsSection";
import { AudioInputSection }      from "./components/AudioInputSection";
import { BottomStatusBar }        from "./components/BottomStatusBar";
import { ConnectionLinesOverlay } from "./components/ConnectionLinesOverlay";
import { NodeGraphView }          from "./components/NodeGraphView";

export type NavTab = "all" | "sounds" | "mic" | "apps";

function App() {
  const [devices,          setDevices]          = useState<AudioDevice[]>([]);
  const [sessions,         setSessions]         = useState<AppSession[]>([]);
  const [loading,          setLoading]          = useState(false);
  const [activeTab,        setActiveTab]        = useState<NavTab>("all");
  const [toast,            setToast]            = useState<{ msg: string; ok: boolean } | null>(null);
  const [draggingSession,  setDraggingSession]  = useState<AppSession | null>(null);
  const [dragPos,          setDragPos]          = useState<{ x: number; y: number } | null>(null);
  const [hoveredDeviceId,  setHoveredDeviceId]  = useState<string | null>(null);
  const [routedOverrides,  setRoutedOverrides]  = useState<Record<number, string>>({});
  const [pollLatencyMs,    setPollLatencyMs]    = useState<number>(0);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [showAllDevices,   setShowAllDevices]   = useState(false);
  const [searchQuery,      setSearchQuery]      = useState("");
  const [viewMode,         setViewMode]         = useState<"matrix" | "graph">("matrix");
  const topRowRef = useRef<HTMLDivElement | null>(null);

  /* ── Toast ───────────────────────────────── */
  const showToast = (msg: string, ok = true) => {
    setToast({ msg, ok });
    setTimeout(() => setToast(null), 3500);
  };

  /* ── Data fetching ───────────────────────── */
  const refreshAudioData = useCallback(async () => {
    setLoading(true);
    const t0 = performance.now();
    try {
      const [fetchedDevices, fetchedSessions] = await Promise.all([
        getAudioDevices(),
        getAppSessions(),
      ]);
      setPollLatencyMs(Math.round(performance.now() - t0));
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
    const interval = setInterval(async () => {
      const t0 = performance.now();
      try {
        const [fetchedDevices, fetchedSessions] = await Promise.all([
          getAudioDevices(),
          getAppSessions(),
        ]);
        setPollLatencyMs(Math.round(performance.now() - t0));
        setDevices(fetchedDevices);
        setSessions(fetchedSessions);
      } catch (err) {
        console.error("Auto-refresh failed:", err);
      }
    }, 2000);
    return () => clearInterval(interval);
  }, [refreshAudioData]);

  /* ── Device handlers ─────────────────────── */
  const handleSetDefault = async (deviceId: string) => {
    try {
      setLoading(true);
      await setDefaultAudioDevice(deviceId);
      await refreshAudioData();
      showToast("Default device updated ✓");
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
      setDevices((prev) => prev.map((d) => (d.id === deviceId ? { ...d, isMuted: newMute } : d)));
    } catch (err) {
      console.error(`Failed to toggle mute for device ${deviceId}:`, err);
    }
  };

  /* ── App/session handlers ────────────────── */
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
      showToast("Audio routed successfully ✓");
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
      setSessions((prev) => prev.map((s) => (s.pid === pid ? { ...s, isMuted: newMute } : s)));
    } catch (err) {
      console.error(`Failed to toggle mute for PID ${pid}:`, err);
    }
  };

  /* ── Derived data ────────────────────────── */
  const q = searchQuery.trim().toLowerCase();

  const filteredDevices = useMemo(
    () =>
      (showAllDevices ? devices : devices.filter((d) => d.state === "Active")).filter(
        (d) => !q || d.name.toLowerCase().includes(q)
      ),
    [devices, showAllDevices, q]
  );

  const renderDevices  = useMemo(() => filteredDevices.filter((d) => d.deviceType === "render"),  [filteredDevices]);
  const captureDevices = useMemo(() => filteredDevices.filter((d) => d.deviceType === "capture"), [filteredDevices]);

  const effectiveSessions = useMemo(
    () =>
      sessions
        .filter((s) => s.pid !== 0)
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

  const counts = useMemo(() => ({
    all:    filteredDevices.length,
    sounds: renderDevices.length,
    mic:    captureDevices.length,
    apps:   effectiveSessions.length,
  }), [filteredDevices, renderDevices, captureDevices, effectiveSessions]);

  const defaultPlaybackDevice = useMemo(
    () => devices.find((d) => d.isDefault && d.deviceType === "render"),
    [devices]
  );

  /* ── Reset all ───────────────────────────── */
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
      showToast(`Reset ${toReset.length} app(s) to default ✓`);
      await refreshAudioData();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      showToast(`Reset failed: ${msg}`, false);
    }
  }, [defaultPlaybackDevice, effectiveSessions, refreshAudioData]);

  /* ── Pointer drag ─────────────────────────── */
  const handleStartAppDrag = useCallback((session: AppSession, clientX: number, clientY: number) => {
    setDraggingSession(session);
    setDragPos({ x: clientX, y: clientY });
  }, []);

  useEffect(() => {
    if (!draggingSession) return;

    const findDropTarget = (x: number, y: number) => {
      for (const el of document.elementsFromPoint(x, y)) {
        const deviceEl = (el as HTMLElement).closest?.("[data-drop-device-id]") as HTMLElement | null;
        if (deviceEl) return deviceEl.dataset.dropDeviceId!;
      }
      return null;
    };

    const onMove = (e: PointerEvent) => {
      setDragPos({ x: e.clientX, y: e.clientY });
      setHoveredDeviceId(findDropTarget(e.clientX, e.clientY));
    };

    const onUp = (e: PointerEvent) => {
      const target = findDropTarget(e.clientX, e.clientY);
      if (target) handleRoute(draggingSession.pid, target);
      setDraggingSession(null);
      setDragPos(null);
      setHoveredDeviceId(null);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [draggingSession]);

  /* ── Determine which sessions to show based on active tab ── */
  const displayedSessions = useMemo(() => {
    if (activeTab === "sounds") return effectiveSessions;
    if (activeTab === "mic")    return [];    // mic tab: show input section only
    if (activeTab === "apps")   return effectiveSessions;
    return effectiveSessions; // "all"
  }, [activeTab, effectiveSessions]);

  const showOutputSection = activeTab !== "mic";
  const showInputSection  = activeTab === "all" || activeTab === "mic";

  /* ── Render ──────────────────────────────── */
  return (
    <div className="app-shell">

      {/* Toast */}
      {toast && (
        <div className={`toast ${toast.ok ? "toast-ok" : "toast-err"}`}>
          {toast.msg}
        </div>
      )}

      {/* Loading bar */}
      {loading && <div className="loading-bar" />}

      {/* Sidebar */}
      <Sidebar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        counts={counts}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((p) => !p)}
      />

      {/* Main area */}
      <div className="main-area">

        {/* Top bar */}
        <TopBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onRefresh={refreshAudioData}
          onToggleSidebar={() => setSidebarCollapsed((p) => !p)}
          showAllDevices={showAllDevices}
          onToggleShowAll={() => setShowAllDevices((p) => !p)}
        />

        {/* Scrollable content */}
        <div className="main-scroll">

          {/* Page header */}
          <div className="page-header">
            <div className="page-header-left">
              <div className="page-eyebrow">
                <span className="eyebrow-label">Audio Routing Engine</span>
                <span className="eyebrow-sep" />
                <span className="eyebrow-status">
                  <span className="live-dot" />
                  WASAPI Active
                </span>
              </div>
              <h1 className="page-title">All Devices &amp; Applications</h1>
              <p className="page-subtitle">
                Drag active apps onto output endpoints to redirect audio streams without latency.
              </p>
            </div>
            <div className="page-header-right">
              <div className="view-toggle">
                <button
                  className={viewMode === "matrix" ? "active" : ""}
                  onClick={() => setViewMode("matrix")}
                >
                  <span className="material-symbols-outlined">splitscreen</span>
                  Matrix
                </button>
                <button
                  className={viewMode === "graph" ? "active" : ""}
                  onClick={() => setViewMode("graph")}
                >
                  <span className="material-symbols-outlined">account_tree</span>
                  Node Graph
                </button>
              </div>
            </div>
          </div>

          {/* ── Node Graph Mode (read-only) ── */}
          {viewMode === "graph" ? (
            <NodeGraphView sessions={effectiveSessions} devices={renderDevices} />
          ) : (
            <>
              {/* ── Section 1 + 2: Active Apps  |  Output Endpoints ── */}
              {(activeTab === "all" || activeTab === "sounds" || activeTab === "apps") && (
                <div className="top-row" ref={topRowRef}>
                  {showOutputSection && (
                    <ConnectionLinesOverlay
                      containerRef={topRowRef}
                      sessions={displayedSessions}
                    />
                  )}
                  {/* Active Apps */}
                  <ActiveAppsSection
                    sessions={displayedSessions}
                    playbackDevices={renderDevices}
                    onVolumeChange={handleVolumeChange}
                    onToggleMute={handleToggleMute}
                    onStartDrag={handleStartAppDrag}
                    draggingSession={draggingSession}
                  />

                  {/* Output Endpoints — hidden in apps-only view */}
                  {showOutputSection && (
                    <OutputEndpointsSection
                      devices={renderDevices}
                      sessions={effectiveSessions}
                      onSetDefault={handleSetDefault}
                      onDeviceVolumeChange={handleDeviceVolumeChange}
                      onDeviceToggleMute={handleDeviceToggleMute}
                      onRouteApp={handleRoute}
                      onRefresh={refreshAudioData}
                      hoveredDeviceId={hoveredDeviceId}
                    />
                  )}
                </div>
              )}

              {/* ── Section 3: Audio Input (All tab & Mic tab) ── */}
              {showInputSection && (
                <AudioInputSection
                  captureDevices={captureDevices}
                  sessions={effectiveSessions}
                  onSetDefaultInput={handleSetDefault}
                  onDeviceVolumeChange={handleDeviceVolumeChange}
                  onDeviceToggleMute={handleDeviceToggleMute}
                  onAppVolumeChange={handleVolumeChange}
                  onAppToggleMute={handleToggleMute}
                />
              )}
            </>
          )}

        </div>{/* /main-scroll */}

        {/* Status Bar pinned at bottom */}
        <BottomStatusBar
          pollLatencyMs={pollLatencyMs}
          activeStreamsCount={effectiveSessions.length}
          devicesCount={filteredDevices.length}
          onResetAllLinks={handleResetAllLinks}
        />
      </div>{/* /main-area */}

      {/* Drag Ghost Bubble */}
      {draggingSession && dragPos && (
        <div
          className="drag-ghost-bubble"
          style={{ left: dragPos.x, top: dragPos.y }}
        >
          <div className="drag-ghost-circle">
            {draggingSession.icon ? (
              <img src={draggingSession.icon} alt={draggingSession.appName} draggable={false} />
            ) : (
              draggingSession.appName
                .split(/[\s.\-_]+/)
                .filter(Boolean)
                .slice(0, 2)
                .map((w) => w[0]?.toUpperCase() || "")
                .join("") || "AP"
            )}
          </div>
          <span className="drag-ghost-label">{draggingSession.appName}</span>
        </div>
      )}

    </div>
  );
}

export default App;
