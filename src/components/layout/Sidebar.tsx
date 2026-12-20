import React, { useState } from "react";
import logoImg from "../../assets/logo.png";
import logoBlackImg from "../../assets/logo-black.png";

export type NavTab = "all" | "sounds" | "mic" | "apps";

interface SidebarProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  viewMode: "matrix" | "graph";
  onViewModeChange: (mode: "matrix" | "graph") => void;
  counts: { all: number; sounds: number; mic: number; apps: number };
  collapsed: boolean;
  darkMode: boolean;
  onToggleCollapse: () => void;
  onOpenSettings: () => void;
}

interface NavItem {
  id: NavTab;
  label: string;
  icon: string;
}

const NAV_ITEMS: NavItem[] = [
  { id: "all",    label: "All Devices",  icon: "auto_awesome_mosaic" },
  { id: "sounds", label: "Sounds",       icon: "volume_up" },
  { id: "mic",    label: "Microphone",   icon: "mic" },
  { id: "apps",   label: "App Sessions", icon: "apps" },
];

const VIEW_ITEMS: { id: "matrix" | "graph"; label: string; icon: string }[] = [
  { id: "matrix", label: "Matrix",     icon: "splitscreen" },
  { id: "graph",  label: "Node Graph", icon: "account_tree" },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onTabChange,
  viewMode,
  onViewModeChange,
  counts,
  collapsed,
  darkMode,
  onToggleCollapse,
  onOpenSettings,
}) => {
  const [viewSectionOpen, setViewSectionOpen] = useState(true);

  const badgeMap: Record<NavTab, number> = {
    all:    counts.all,
    sounds: counts.sounds,
    mic:    counts.mic,
    apps:   counts.apps,
  };

  return (
    <aside className={`sb-shell${collapsed ? " is-closed" : " is-open"}`}>
      <div className="sb-surface">
        {/* Floating Icon Rail (Closed pill content) */}
        <div className="sb-rail" role="navigation" aria-label="Quick navigation">
        <button
          type="button"
          className="sb-rail-btn sb-rail-toggle"
          onClick={onToggleCollapse}
          data-tooltip={collapsed ? "Expand Sidebar" : "Collapse Sidebar"}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!collapsed}
        >
          <img
            src={darkMode ? logoImg : logoBlackImg}
            alt="AudioFork"
            draggable={false}
            className="sb-rail-logo"
          />
        </button>

        <div className="sb-rail-sep" />

        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`sb-rail-btn${isActive ? " is-active" : ""}`}
              onClick={() => onTabChange(item.id)}
              data-tooltip={item.label}
              aria-label={item.label}
              aria-current={isActive ? "page" : undefined}
            >
              <span className="material-symbols-outlined">{item.icon}</span>
            </button>
          );
        })}

        <div className="sb-rail-sep" />

        <button
          type="button"
          className="sb-rail-btn"
          onClick={() =>
            onViewModeChange(viewMode === "matrix" ? "graph" : "matrix")
          }
          data-tooltip={
            viewMode === "matrix" ? "Switch to Node Graph" : "Switch to Matrix"
          }
          aria-label="Toggle view mode"
        >
          <span className="material-symbols-outlined">
            {viewMode === "matrix" ? "account_tree" : "splitscreen"}
          </span>
        </button>

        <button
          type="button"
          className="sb-rail-btn"
          onClick={onOpenSettings}
          data-tooltip="Settings"
          aria-label="Open settings"
        >
          <span className="material-symbols-outlined">settings</span>
        </button>
      </div>

      {/* Expandable Glass Panel */}
      <div className="sb-panel" aria-hidden={collapsed}>
        <div className="sb-panel-inner">
          {/* Header */}
          <div className="sb-header">
            <div className="sb-header-text">
              <div className="sb-title">AudioFork</div>
              <div className="sb-subtitle">All Audio Devices</div>
            </div>
            <button
              type="button"
              className="sb-circle-btn"
              onClick={onToggleCollapse}
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
            >
              <span className="material-symbols-outlined">chevron_left</span>
            </button>
          </div>

          {/* Primary Navigation */}
          <nav className="sb-nav" aria-label="Main navigation">
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`sb-item${isActive ? " is-active" : ""}`}
                  onClick={() => onTabChange(item.id)}
                  aria-current={isActive ? "page" : undefined}
                >
                  <span className="material-symbols-outlined sb-item-icon">
                    {item.icon}
                  </span>
                  <span className="sb-item-label">{item.label}</span>
                  {badgeMap[item.id] > 0 && (
                    <span className="sb-badge">{badgeMap[item.id]}</span>
                  )}
                </button>
              );
            })}

            {/* Collapsible View Section */}
            <div className="sb-section">
              <button
                type="button"
                className="sb-section-header"
                onClick={() => setViewSectionOpen((prev) => !prev)}
                aria-expanded={viewSectionOpen}
              >
                <span>Views</span>
                <span
                  className={`material-symbols-outlined sb-chevron${
                    viewSectionOpen ? " is-open" : ""
                  }`}
                >
                  expand_more
                </span>
              </button>

              {viewSectionOpen && (
                <div className="sb-section-list">
                  {VIEW_ITEMS.map((item) => {
                    const isActive = viewMode === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        className={`sb-item${isActive ? " is-active" : ""}`}
                        onClick={() => onViewModeChange(item.id)}
                      >
                        <span className="material-symbols-outlined sb-item-icon">
                          {item.icon}
                        </span>
                        <span className="sb-item-label">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </nav>

          {/* Footer */}
          <div className="sb-footer">
            <button
              type="button"
              className="sb-item"
              onClick={onOpenSettings}
            >
              <span className="material-symbols-outlined sb-item-icon">
                settings
              </span>
              <span className="sb-item-label">Settings</span>
            </button>
          </div>
        </div>
      </div>
      </div>
    </aside>
  );
};
