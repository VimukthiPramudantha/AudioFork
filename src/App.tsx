import { useState, useEffect, useMemo, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Toaster } from "sonner";
import "./App.css";

import { Sidebar }                from "./components/layout/Sidebar";
import { TopBar }                 from "./components/layout/TopBar";
import { BottomStatusBar }        from "./components/layout/BottomStatusBar";
import { ActiveAppsSection }      from "./components/apps/ActiveAppsSection";
import { OutputEndpointsSection } from "./components/devices/OutputEndpointsSection";
import { AudioInputSection }      from "./components/devices/AudioInputSection";
import { ConnectionLinesOverlay } from "./components/routing/ConnectionLinesOverlay";
import { NodeGraphView }          from "./components/routing/NodeGraphView";
import { DragGhostBubble }        from "./components/routing/DragGhostBubble";
import { EqualizerModal }         from "./components/modals/EqualizerModal";
import { SettingsModal }          from "./components/modals/SettingsModal";

import { useAudioData }      from "./hooks/useAudioData";
import { useAppDrag }        from "./hooks/useAppDrag";
import { useAppUpdate }      from "./hooks/useAppUpdate";
import { useInAppShortcuts } from "./hooks/useInAppShortcuts";
import { useGlobalHotkeys }  from "./hooks/useGlobalHotkeys";
import { useWirelessEvents } from "./hooks/useWirelessEvents";

export type NavTab = "all" | "sounds" | "mic" | "apps";

function App() {
  const [activeTab,        setActiveTab]        = useState<NavTab>("all");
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
  const topRowRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", darkMode ? "dark" : "light");
    localStorage.setItem("audiofork-theme", darkMode ? "dark" : "light");
    invoke("set_window_theme", { dark: darkMode }).catch(() => {});
  }, [darkMode]);

  useEffect(() => {
    const preventRangeScroll = (e: WheelEvent) => {
      if (
        (e.target as HTMLElement | null)?.closest?.(
          '.vol-row, .endpoint-vol-row, .gain-row, input[type="range"]'
        )
      ) {
        e.preventDefault();
      }
    };
    document.addEventListener("wheel", preventRangeScroll, {
      passive: false,
      capture: true,
    });
    return () =>
      document.removeEventListener("wheel", preventRangeScroll, { capture: true });
  }, []);

  const {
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
  } = useAudioData(showAllDevices, searchQuery);

  const { draggingSession, dragPos, hoveredDeviceId, handleStartAppDrag } =
    useAppDrag(handleRoute);

  const {
    currentVersion,
    status: updateStatus,
    progress: updateProgress,
    error: updateError,
    updateAvailable,
    latestVersion,
    isUpdating,
    checkForUpdates,
    installUpdate,
  } = useAppUpdate();

  useGlobalHotkeys(refreshAudioData);
  useWirelessEvents(refreshAudioData);

  useInAppShortcuts({
    activeTab,
    showSettings,
    showEqualizer,
    searchQuery,
    onTabChange: setActiveTab,
    onToggleViewMode: () =>
      setViewMode((prev) => (prev === "matrix" ? "graph" : "matrix")),
    onToggleSidebar: () => setSidebarCollapsed((prev) => !prev),
    onFocusSearch: () => {
      searchInputRef.current?.focus();
      searchInputRef.current?.select();
    },
    onClearSearch: () => setSearchQuery(""),
    onRefresh: refreshAudioData,
    onToggleEqualizer: () => setShowEqualizer((prev) => !prev),
    onToggleSettings: () => setShowSettings((prev) => !prev),
    onCloseModals: () => {
      setShowSettings(false);
      setShowEqualizer(false);
    },
  });

  const displayedSessions = useMemo(() => {
    if (activeTab === "mic") return [];
    return effectiveSessions;
  }, [activeTab, effectiveSessions]);

  const showOutputSection = activeTab !== "mic";
  const showInputSection  = activeTab === "all" || activeTab === "mic";

  return (
    <div className="app-shell">
      <Toaster
        position="bottom-center"
        theme={darkMode ? "dark" : "light"}
      />

      {loading && <div className="loading-bar" />}

      <Sidebar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        counts={counts}
        collapsed={sidebarCollapsed}
        darkMode={darkMode}
        onToggleCollapse={() => setSidebarCollapsed((p) => !p)}
        onOpenSettings={() => setShowSettings(true)}
        updateAvailable={updateAvailable}
      />

      <div className="main-area">
        <TopBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onRefresh={refreshAudioData}
          onToggleSidebar={() => setSidebarCollapsed((p) => !p)}
          onOpenEqualizer={() => setShowEqualizer(true)}
          showAllDevices={showAllDevices}
          onToggleShowAll={() => setShowAllDevices((p) => !p)}
          searchInputRef={searchInputRef}
        />

        <div className="main-scroll">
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
                <span
                  className={`view-toggle-indicator${viewMode === "graph" ? " right" : ""}`}
                  aria-hidden="true"
                />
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

          <div key={`${viewMode}-${activeTab}`} className="page-transition">
          {viewMode === "graph" ? (
            <NodeGraphView sessions={effectiveSessions} devices={renderDevices} />
          ) : (
            <>
              {(activeTab === "all" || activeTab === "sounds" || activeTab === "apps") && (
                <div
                  className="top-row"
                  ref={topRowRef}
                  style={
                    activeTab === "sounds" || activeTab === "apps"
                      ? { gridTemplateColumns: "1fr" }
                      : undefined
                  }
                >
                  {showOutputSection && activeTab !== "sounds" && activeTab !== "apps" && (
                    <ConnectionLinesOverlay
                      containerRef={topRowRef}
                      sessions={displayedSessions}
                    />
                  )}
                  {activeTab !== "sounds" && (
                    <ActiveAppsSection
                      sessions={displayedSessions}
                      playbackDevices={renderDevices}
                      onVolumeChange={handleVolumeChange}
                      onToggleMute={handleToggleMute}
                      onMuteAll={handleMuteAll}
                      onStartDrag={handleStartAppDrag}
                      draggingSession={draggingSession}
                    />
                  )}

                  {showOutputSection && activeTab !== "apps" && (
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
          </div>
        </div>

        <BottomStatusBar
          pollLatencyMs={pollLatencyMs}
          activeStreamsCount={effectiveSessions.length}
          devicesCount={filteredDevices.length}
          onResetAllLinks={handleResetAllLinks}
        />
      </div>

      {draggingSession && dragPos && (
        <DragGhostBubble session={draggingSession} position={dragPos} />
      )}

      {showEqualizer && (
        <EqualizerModal
          bands={eqBands}
          onChangeBand={(idx, val) =>
            setEqBands((prev) => prev.map((b, i) => (i === idx ? val : b)))
          }
          onReset={() => setEqBands([0, 0, 0, 0, 0])}
          onClose={() => setShowEqualizer(false)}
        />
      )}

      {showSettings && (
        <SettingsModal
          darkMode={darkMode}
          onToggleDarkMode={setDarkMode}
          currentVersion={currentVersion}
          updateStatus={updateStatus}
          updateProgress={updateProgress}
          updateError={updateError}
          updateAvailable={updateAvailable}
          latestVersion={latestVersion}
          isUpdating={isUpdating}
          onCheckForUpdates={checkForUpdates}
          onInstallUpdate={installUpdate}
          outputDevices={renderDevices}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  );
}

export default App;
