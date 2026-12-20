import React from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";

interface TopBarProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onRefresh: () => void;
  onToggleSidebar: () => void;
  onOpenEqualizer: () => void;
  showAllDevices: boolean;
  onToggleShowAll: () => void;
  searchInputRef?: React.RefObject<HTMLInputElement | null>;
}

export const TopBar: React.FC<TopBarProps> = ({
  searchQuery,
  onSearchChange,
  onRefresh,
  onToggleSidebar,
  onOpenEqualizer,
  showAllDevices,
  onToggleShowAll,
  searchInputRef,
}) => {
  const appWindow = getCurrentWindow();

  return (
    <header className="topbar" data-tauri-drag-region>
      <div className="topbar-left">
        
        {/* <button
          className="topbar-icon-btn"
          onClick={onToggleSidebar}
          title="Toggle sidebar"
        >
          <span className="material-symbols-outlined">dock_to_left</span>
        </button> */}

        {/* Search */}
        <div className="topbar-search">
          <span className="material-symbols-outlined">search</span>
          <input
            ref={searchInputRef}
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

        {/* Window Controls */}
        <div className="topbar-window-controls">
          <button
            className="win-btn win-btn-min"
            onClick={() => appWindow.minimize()}
            title="Minimize"
            aria-label="Minimize window"
          >
            <span className="material-symbols-outlined">remove</span>
          </button>
          <button
            className="win-btn win-btn-max"
            onClick={() => appWindow.toggleMaximize()}
            title="Maximize / Restore"
            aria-label="Maximize or restore window"
          >
            <span className="material-symbols-outlined">crop_square</span>
          </button>
          <button
            className="win-btn win-btn-close"
            onClick={() => appWindow.close()}
            title="Close"
            aria-label="Close window"
          >
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>
      </div>
    </header>
  );
};
