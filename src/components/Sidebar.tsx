import React from "react";

export type NavTab = "all" | "sounds" | "mic" | "apps";

interface SidebarProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  counts: { all: number; sounds: number; mic: number; apps: number };
  collapsed: boolean;
  onToggleCollapse: () => void;
}

interface NavItem {
  id: NavTab;
  label: string;
  icon: string;
  badge?: number;
}

const NAV_ITEMS: NavItem[] = [
  { id: "all",    label: "All Devices",  icon: "grid_view" },
  { id: "sounds", label: "Sounds",       icon: "volume_up" },
  { id: "mic",    label: "Microphone",   icon: "mic" },
  { id: "apps",   label: "App Sessions", icon: "apps" },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onTabChange,
  counts,
  collapsed,
  onToggleCollapse,
}) => {
  const badgeMap: Record<NavTab, number> = {
    all:    counts.all,
    sounds: counts.sounds,
    mic:    counts.mic,
    apps:   counts.apps,
  };

  return (
    <aside className={`sidebar${collapsed ? " collapsed" : ""}`}>

      {/* Traffic Lights */}
      <div className="sidebar-traffic">
        <span className="traffic-dot traffic-red"   onClick={onToggleCollapse} title="Collapse sidebar" />
        <span className="traffic-dot traffic-yellow" title="Minimize" />
        <span className="traffic-dot traffic-green"  title="Maximize" />
      </div>

      {/* Brand */}
      <div className="sidebar-brand">
        <div className="sidebar-brand-icon">
          <span className="material-symbols-outlined">graphic_eq</span>
        </div>
        <div className="sidebar-brand-text">
          <div className="sidebar-brand-name">AudioFork</div>
          <div className="sidebar-brand-sub">WASAPI Engine</div>
        </div>
      </div>

      {/* Nav */}
      <nav className="sidebar-nav">
        <span className="sidebar-section-title">Routing</span>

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
        <span className="sidebar-section-title">Monitor</span>

        <button className="nav-item" title={collapsed ? "Level Meter" : undefined}>
          <span className="material-symbols-outlined">equalizer</span>
          <span className="sidebar-label">Level Meter</span>
        </button>

        <button className="nav-item" title={collapsed ? "Virtual Buses" : undefined}>
          <span className="material-symbols-outlined">account_tree</span>
          <span className="sidebar-label">Virtual Buses</span>
        </button>
      </nav>

      {/* Footer */}
      <div className="sidebar-footer">
        <button className="nav-item" title={collapsed ? "Settings" : undefined}>
          <span className="material-symbols-outlined">settings</span>
          <span className="sidebar-label">Settings</span>
        </button>
        <div className="sidebar-footer-text">
          <span className="sidebar-footer-label">Windows 10+ Ready</span>
          <span className="sidebar-status-dot" />
        </div>
      </div>

    </aside>
  );
};
