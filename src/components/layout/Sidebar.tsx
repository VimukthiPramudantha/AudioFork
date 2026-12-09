import React from "react";
import logoImg from "../../assets/logo.png";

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
  badge?: number;
}

const NAV_ITEMS: NavItem[] = [
  { id: "all",    label: "All Devices",  icon: "auto_awesome_mosaic" },
  { id: "sounds", label: "Sounds",       icon: "volume_up" },
  { id: "mic",    label: "Microphone",   icon: "mic_double" },
  { id: "apps",   label: "App Sessions", icon: "view_apps" },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onTabChange,
  viewMode,
  onViewModeChange,
  counts,
  collapsed,
  darkMode,
  onToggleCollapse: _onToggleCollapse,
  onOpenSettings,
}) => {
  const badgeMap: Record<NavTab, number> = {
    all:    counts.all,
    sounds: counts.sounds,
    mic:    counts.mic,
    apps:   counts.apps,
  };

  return (
    <aside className={`sidebar${collapsed ? " collapsed" : ""}`}>

      <div className="sidebar-traffic">
        
      </div>

      {/* Brand */}
      <div className="sidebar-brand">
        <div className="sidebar-brand-icon">
          {darkMode ? (
            <img
              src={logoImg}
              alt="AudioFork"
              draggable={false}
              style={{ width: 32, height: 32, objectFit: "contain" }}
            />
          ) : (
            <span className="material-symbols-outlined">graphic_eq</span>
          )}
        </div>
        <div className="sidebar-brand-text">
          <div className="sidebar-brand-name">AudioFork</div>
          {/* <div className="sidebar-brand-sub">WASAPI Engine</div> */}
        </div>
      </div>

      {/* Nav */}
      <nav className="sidebar-nav">
        <span className="sidebar-section-title">Menu</span>

        {NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            className={`nav-item${activeTab === item.id ? " active" : ""}`}
            onClick={() => onTabChange(item.id)}
            title={collapsed ? item.label : undefined}
          >
            <span className="material-symbols-outlined">{item.icon}</span>
            <span className="sidebar-label">{item.label}</span>
            {badgeMap[item.id] > 0 && (
              <span className="nav-badge">{badgeMap[item.id]}</span>
            )}
          </button>
        ))}

        <div className="sidebar-divider" />
        <span className="sidebar-section-title">View</span>

        <button
          className={`nav-item${viewMode === "matrix" ? " active" : ""}`}
          onClick={() => onViewModeChange("matrix")}
          title={collapsed ? "Matrix" : undefined}
        >
          <span className="material-symbols-outlined">splitscreen</span>
          <span className="sidebar-label">Matrix</span>
        </button>

        <button
          className={`nav-item${viewMode === "graph" ? " active" : ""}`}
          onClick={() => onViewModeChange("graph")}
          title={collapsed ? "Node Graph" : undefined}
        >
          <span className="material-symbols-outlined">account_tree</span>
          <span className="sidebar-label">Node Graph</span>
        </button>
      </nav>

      {/* Footer */}
      <div className="sidebar-footer">
        <button className="nav-item" onClick={onOpenSettings} title={collapsed ? "Settings" : undefined}>
          <span className="material-symbols-outlined">settings</span>
          <span className="sidebar-label">Settings</span>
        </button>
      </div>

    </aside>
  );
};
