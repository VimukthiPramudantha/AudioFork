import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import toast, { Toaster } from "react-hot-toast";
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
import { Sidebar }                from "./components/layout/Sidebar";
import { TopBar }                 from "./components/layout/TopBar";
import { BottomStatusBar }        from "./components/layout/BottomStatusBar";
import { ActiveAppsSection }      from "./components/apps/ActiveAppsSection";
import { OutputEndpointsSection } from "./components/devices/OutputEndpointsSection";
import { AudioInputSection }      from "./components/devices/AudioInputSection";
import { ConnectionLinesOverlay } from "./components/routing/ConnectionLinesOverlay";
import { NodeGraphView }          from "./components/routing/NodeGraphView";

export type NavTab = "all" | "sounds" | "mic" | "apps";

function App() {
  const [devices,          setDevices]          = useState<AudioDevice[]>([]);
  const [sessions,         setSessions]         = useState<AppSession[]>([]);
  const [loading,          setLoading]          = useState(false);
  const [activeTab,        setActiveTab]        = useState<NavTab>("all");
  const [draggingSession,  setDraggingSession]  = useState<AppSession | null>(null);
  const [dragPos,          setDragPos]          = useState<{ x: number; y: number } | null>(null);
  const [hoveredDeviceId,  setHoveredDeviceId]  = useState<string | null>(null);
  const [routedOverrides,  setRoutedOverrides]  = useState<Record<number, string>>({});
  const [pollLatencyMs,    setPollLatencyMs]    = useState<number>(0);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(true);
  const [showAllDevices,   setShowAllDevices]   = useState(false);
  const [searchQuery,      setSearchQuery]      = useState("");
  const [viewMode,         setViewMode]         = useState<"matrix" | "graph">("matrix");
  const [showSettings,     setShowSettings]     = useState(false);
  const [showEqualizer,    setShowEqualizer]    = useState(false);
  const [eqBands,          setEqBands]          = useState<number[]>([0, 0, 0, 0, 0]);
  const [darkMode,         setDarkMode]         = useState(() => {
    return localStorage.getItem("audiofork-theme") === "dark";
  });
  const [removedDeviceIds, setRemovedDeviceIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem("audiofork-removed-devices") || "[]");
    } catch {
      return [];
    }
  });
  const topRowRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", darkMode ? "dark" : "light");
    localStorage.setItem("audiofork-theme", darkMode ? "dark" : "light");
    invoke("set_window_theme", { dark: darkMode }).catch(() => {});
  }, [darkMode]);

  const showToast = (msg: string, ok = true) => {
    if (ok) {
      toast.success(msg, { position: "bottom-center" });
    } else {
      toast.error(msg, { position: "bottom-center" });
    }
  };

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

  const handleRemoveDevice = (deviceId: string) => {
    setRemovedDeviceIds((prev) => {
      const next = prev.includes(deviceId) ? prev : [...prev, deviceId];
      localStorage.setItem("audiofork-removed-devices", JSON.stringify(next));
      return next;
    });
    showToast("Offline device removed ✓");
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

  /* ── Derived data ────────────────────────── */
  const q = searchQuery.trim().toLowerCase();

  const filteredDevices = useMemo(
    () =>
      (showAllDevices ? devices : devices.filter((d) => d.state === "Active"))
        .filter((d) => !removedDeviceIds.includes(d.id))
        .filter((d) => !q || d.name.toLowerCase().includes(q)),
    [devices, showAllDevices, removedDeviceIds, q]
  );

  const renderDevices  = useMemo(() => filteredDevices.filter((d) => d.deviceType === "render"),  [filteredDevices]);
  const captureDevices = useMemo(() => filteredDevices.filter((d) => d.deviceType === "capture"), [filteredDevices]);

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

  const displayedSessions = useMemo(() => {
    if (activeTab === "sounds") return effectiveSessions;
    if (activeTab === "mic")    return [];    
    if (activeTab === "apps")   return effectiveSessions;
    return effectiveSessions; 
  }, [activeTab, effectiveSessions]);

  const showOutputSection = activeTab !== "mic";
  const showInputSection  = activeTab === "all" || activeTab === "mic";

  return (
    <div className="app-shell">
      <Toaster
        position="bottom-center"
        containerStyle={{ bottom: 24 }}
        toastOptions={{
          style: {
            padding: "10px 16px",
            background: darkMode
              ? "radial-gradient(ellipse 150% 130% at 30% 0%, rgba(68, 79, 239, 0.24) 0%, rgba(26, 63, 186, 0.1) 55%, transparent 90%), rgba(33, 34, 42, 0.92)"
              : "linear-gradient(135deg, rgba(214, 245, 232, 0.92), rgba(255, 255, 255, 0.92))",
            color: "var(--text)",
            border: darkMode
              ? "1px solid rgba(68, 79, 239, 0.3)"
              : "1px solid rgba(16, 185, 129, 0.28)",
            backdropFilter: "blur(14px)",
            WebkitBackdropFilter: "blur(14px)",
            boxShadow: "var(--shadow-md)",
          },
        }}
      />

      {/* Loading bar */}
      {loading && <div className="loading-bar" />}

      {/* Sidebar */}
      <Sidebar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        counts={counts}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((p) => !p)}
        onOpenSettings={() => setShowSettings(true)}
      />

      {/* Main area */}
      <div className="main-area">

        <TopBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onRefresh={refreshAudioData}
          onToggleSidebar={() => setSidebarCollapsed((p) => !p)}
          onOpenEqualizer={() => setShowEqualizer(true)}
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
                    onMuteAll={handleMuteAll}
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
                      onRemoveDevice={handleRemoveDevice}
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

      {/* Equalizer Modal */}
      {showEqualizer && (
        <div className="settings-backdrop" onClick={() => setShowEqualizer(false)}>
          <div className="settings-modal" style={{ width: 420 }} onClick={(e) => e.stopPropagation()}>
            <div className="settings-modal-header">
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span className="material-symbols-outlined" style={{ color: "var(--primary)", fontSize: 20 }}>equalizer</span>
                <span className="settings-modal-title">5-Band Equalizer</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <button
                  className="btn-set-default"
                  onClick={() => setEqBands([0, 0, 0, 0, 0])}
                >
                  Reset
                </button>
                <button className="icon-btn" onClick={() => setShowEqualizer(false)} title="Close">
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {["60 Hz", "230 Hz", "910 Hz", "3.6 kHz", "14 kHz"].map((label, idx) => (
                <div key={label} style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <span style={{ width: 52, fontSize: 11, fontWeight: 600, color: "var(--text-secondary)" }}>
                    {label}
                  </span>
                  <input
                    type="range"
                    min={-12}
                    max={12}
                    step={1}
                    value={eqBands[idx]}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setEqBands((prev) => prev.map((b, i) => (i === idx ? val : b)));
                    }}
                    style={{ flex: 1 }}
                  />
                  <span style={{ width: 44, textAlign: "right", fontSize: 11, fontFamily: "monospace", color: "var(--text)" }}>
                    {eqBands[idx] > 0 ? `+${eqBands[idx]}` : eqBands[idx]} dB
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Settings Modal */}
      {showSettings && (
        <div className="settings-backdrop" onClick={() => setShowSettings(false)}>
          <div className="settings-modal" onClick={(e) => e.stopPropagation()}>
            <div className="settings-modal-header">
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span className="material-symbols-outlined" style={{ color: "var(--primary)", fontSize: 20 }}>settings</span>
                <span className="settings-modal-title">Settings</span>
              </div>
              <button className="icon-btn" onClick={() => setShowSettings(false)} title="Close">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="settings-row">
              <div>
                <div className="settings-row-title">Dark Mode</div>
                <div className="settings-row-sub">Switch between light and dark appearance</div>
              </div>

              {/* From Uiverse.io by njesenberger */}
              <div className="toggle-container">
                <input
                  type="checkbox"
                  className="toggle-input"
                  checked={darkMode}
                  onChange={(e) => setDarkMode(e.target.checked)}
                  aria-label="Toggle Dark Mode"
                />
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 292 142" className="toggle">
                  <path d="M71 142C31.7878 142 0 110.212 0 71C0 31.7878 31.7878 0 71 0C110.212 0 119 30 146 30C173 30 182 0 221 0C260 0 292 31.7878 292 71C292 110.212 260.212 142 221 142C181.788 142 173 112 146 112C119 112 110.212 142 71 142Z" className="toggle-background" />
                  <rect rx="6" height="64" width="12" y="39" x="64" className="toggle-icon on" />
                  <path d="M221 91C232.046 91 241 82.0457 241 71C241 59.9543 232.046 51 221 51C209.954 51 201 59.9543 201 71C201 82.0457 209.954 91 221 91ZM221 103C238.673 103 253 88.6731 253 71C253 53.3269 238.673 39 221 39C203.327 39 189 53.3269 189 71C189 88.6731 203.327 103 221 103Z" fillRule="evenodd" className="toggle-icon off" />
                  <g filter="url('#goo')">
                    <rect fill="#fff" rx="29" height="58" width="116" y="42" x="13" className="toggle-circle-center" />
                    <rect fill="#fff" rx="58" height="114" width="114" y="14" x="14" className="toggle-circle left" />
                    <rect fill="#fff" rx="58" height="114" width="114" y="14" x="164" className="toggle-circle right" />
                  </g>
                  <filter id="goo">
                    <feGaussianBlur stdDeviation="10" result="blur" in="SourceGraphic" />
                    <feColorMatrix result="goo" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -7" mode="matrix" in="blur" />
                  </filter>
                </svg>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

export default App;
