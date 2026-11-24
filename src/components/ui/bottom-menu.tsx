import React, { useState } from "react";
import "./bottom-menu.css";

export interface MenuItem {
  id?: string;
  icon: (props: React.SVGProps<SVGSVGElement>) => React.ReactNode;
  label: string;
  badge?: number | string;
  onClick?: () => void;
}

export interface MenuBarProps {
  items: MenuItem[];
  activeIndex?: number;
  onSelect?: (index: number, item: MenuItem) => void;
  className?: string;
  orientation?: "horizontal" | "vertical";
}

export const MenuBar: React.FC<MenuBarProps> = ({
  items,
  activeIndex: controlledIndex,
  onSelect,
  className = "",
  orientation = "vertical",
}) => {
  const [internalActive, setInternalActive] = useState(0);
  const activeIndex = controlledIndex !== undefined ? controlledIndex : internalActive;

  const handleClick = (index: number, item: MenuItem) => {
    if (controlledIndex === undefined) {
      setInternalActive(index);
    }
    if (onSelect) {
      onSelect(index, item);
    }
    if (item.onClick) {
      item.onClick();
    }
  };

  return (
    <nav
      className={`bottom-menu-bar ${orientation === "vertical" ? "orientation-vertical" : "orientation-horizontal"} ${className}`}
      role="tablist"
      aria-label="Navigation"
    >
      <div className="menu-bar-inner">
        {items.map((item, index) => {
          const isActive = index === activeIndex;
          const Icon = item.icon;
          return (
            <button
              key={item.id || item.label || index}
              role="tab"
              aria-selected={isActive}
              tabIndex={0}
              className={`menu-bar-item ${isActive ? "active" : ""}`}
              onClick={() => handleClick(index, item)}
              title={item.label}
            >
              <div className="menu-bar-icon-wrapper">
                <Icon className="menu-bar-icon" />
                {item.badge !== undefined && (
                  <span className="menu-bar-badge">{item.badge}</span>
                )}
              </div>
              <span className="menu-bar-label">{item.label}</span>
              {isActive && <span className="menu-bar-active-indicator" />}
            </button>
          );
        })}
      </div>
    </nav>
  );
};
