import React from "react";

interface TopBarProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onRefresh: () => void;
  onToggleSidebar: () => void;
  onOpenEqualizer: () => void;
  showAllDevices: boolean;
  onToggleShowAll: () => void;
  updateAvailable?: boolean;
  latestVersion?: string | null;
  isUpdating?: boolean;
  onInstallUpdate?: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  searchQuery,
  onSearchChange,
  onRefresh,
  onToggleSidebar,
  onOpenEqualizer,
  showAllDevices,
  onToggleShowAll,
  updateAvailable,
  latestVersion,
  isUpdating,
  onInstallUpdate,
}) => {
  return (
    <header className="topbar">
      <div className="topbar-left">
        {/* Sidebar toggle */}
        <button
          className="topbar-icon-btn"
          onClick={onToggleSidebar}
          title="Toggle sidebar"
        >
          <span className="material-symbols-outlined">dock_to_left</span>
        </button>

        {/* Search */}
        <div className="topbar-search">
          <span className="material-symbols-outlined">search</span>
          <input
            type="text"
            placeholder="Search apps, devices..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </div>
      </div>

      <div className="topbar-right">
        {/* Show Disconnected toggle */}
        <div className="topbar-segment">
          <button
            className={!showAllDevices ? "active" : ""}
            onClick={() => showAllDevices && onToggleShowAll()}
          >
            Active Only
          </button>
          <button
            className={showAllDevices ? "active" : ""}
            onClick={() => !showAllDevices && onToggleShowAll()}
          >
            All Devices
          </button>
        </div>

        {/* Refresh */}
        <button
          className="topbar-icon-btn"
          onClick={onRefresh}
          title="Refresh devices & sessions"
        >
          <span className="material-symbols-outlined">sync</span>
        </button>

        {/* Equalizer */}
        <button
          className="topbar-icon-btn"
          onClick={onOpenEqualizer}
          title="Equalizer"
        >
          <span className="material-symbols-outlined">tune</span>
        </button>

        {/* One-tap Update */}
        {updateAvailable && (
          <button
            className="btn-set-default"
            onClick={onInstallUpdate}
            disabled={isUpdating}
            title={`Download and install v${latestVersion}`}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 5,
              padding: "5px 10px",
              fontSize: 11,
              fontWeight: 600,
              cursor: isUpdating ? "wait" : "pointer",
            }}
          >
            <span className="material-symbols-outlined" style={{ fontSize: 15 }}>
              {isUpdating ? "downloading" : "system_update"}
            </span>
            {isUpdating ? "Updating..." : `Update v${latestVersion}`}
          </button>
        )}
      </div>
    </header>
  );
};
