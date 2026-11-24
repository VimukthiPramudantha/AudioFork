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
}

export const MenuBar: React.FC<MenuBarProps> = ({
  items,
  activeIndex: controlledIndex,
  onSelect,
  className = "",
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
      className={`bottom-menu-container ${className}`}
      role="tablist"
      aria-label="Navigation"
    >
      <div className="bottom-menu-dock">
        {items.map((item, index) => {
          const isActive = index === activeIndex;
          const Icon = item.icon;
          return (
            <button
              key={item.id || item.label || index}
              role="tab"
              aria-selected={isActive}
              tabIndex={0}
              className={`bottom-menu-item ${isActive ? "active" : ""}`}
              onClick={() => handleClick(index, item)}
              aria-label={item.label}
            >
              <div className="bottom-menu-icon-wrapper">
                <Icon className="bottom-menu-icon" />
              </div>

              {/* Top-right corner badge */}
              {item.badge !== undefined && (
                <span className="bottom-menu-badge">{item.badge}</span>
              )}

              {/* Tooltip on hover */}
              <span className="bottom-menu-tooltip" role="tooltip">
                {item.label}
              </span>

              {/* Active dot indicator */}
              {isActive && <span className="bottom-menu-active-dot" />}
            </button>
          );
        })}
      </div>
    </nav>
  );
};
