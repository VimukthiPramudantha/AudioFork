import React from "react";

interface TopBarProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onRefresh: () => void;
  onToggleSidebar: () => void;
  showAllDevices: boolean;
  onToggleShowAll: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  searchQuery,
  onSearchChange,
  onRefresh,
  onToggleSidebar,
  showAllDevices,
  onToggleShowAll,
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

        {/* Tune */}
        <button className="topbar-icon-btn" title="Audio settings">
          <span className="material-symbols-outlined">tune</span>
        </button>

        {/* Notifications */}
        <button className="topbar-icon-btn topbar-notification-btn" title="Notifications">
          <span className="material-symbols-outlined">notifications</span>
          <span className="notif-dot" />
        </button>

        {/* Avatar */}
        <div className="topbar-avatar" title="Profile">
          <span className="material-symbols-outlined">person</span>
        </div>
      </div>
    </header>
  );
};
