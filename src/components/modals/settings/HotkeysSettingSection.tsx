import React, { useState } from "react";
import { IN_APP_SHORTCUTS } from "../../../hooks/useInAppShortcuts";

export const HotkeysSettingSection: React.FC = () => {
  const [showHotkeys, setShowHotkeys] = useState(false);

  const navShortcuts = IN_APP_SHORTCUTS.filter((s) => s.category === "Navigation");
  const actionShortcuts = IN_APP_SHORTCUTS.filter((s) => s.category === "Actions");

  return (
    <>
      <div
        className="settings-row"
        style={{ marginTop: 12, cursor: "pointer" }}
        onClick={() => setShowHotkeys((p) => !p)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setShowHotkeys((p) => !p);
          }
        }}
      >
        <div>
          <div className="settings-row-title">HotKeys</div>
          <div className="settings-row-sub">
            View in-app keyboard shortcuts
          </div>
        </div>
        <span
          className="material-symbols-outlined"
          style={{
            color: "var(--text-muted, var(--text))",
            fontSize: 20,
            transition: "transform 0.15s ease",
            transform: showHotkeys ? "rotate(180deg)" : "rotate(0deg)",
          }}
        >
          expand_more
        </span>
      </div>

      {showHotkeys && (
        <div
          style={{
            marginTop: 8,
            padding: "10px 12px",
            borderRadius: 10,
            border: "1px solid var(--border, rgba(128,128,128,0.2))",
            background: "var(--surface-2, rgba(128,128,128,0.06))",
            maxHeight: 260,
            overflowY: "auto",
          }}
        >
          {[
            { label: "In-App Navigation", items: navShortcuts },
            { label: "Quick Actions & Utilities", items: actionShortcuts },
          ].map((group, groupIdx) => (
            <div key={group.label} style={{ marginTop: groupIdx > 0 ? 12 : 0 }}>
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  textTransform: "uppercase",
                  letterSpacing: "0.04em",
                  opacity: 0.65,
                  marginBottom: 6,
                }}
              >
                {group.label}
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {group.items.map((shortcut) => (
                  <div
                    key={shortcut.id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 12,
                      fontSize: 12,
                    }}
                  >
                    <span style={{ opacity: 0.88 }}>{shortcut.description}</span>
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 4,
                        flexShrink: 0,
                      }}
                    >
                      {shortcut.keys.map((k, i) =>
                        k === "/" ? (
                          <span
                            key={`${shortcut.id}-sep-${i}`}
                            style={{ fontSize: 10, opacity: 0.6 }}
                          >
                            /
                          </span>
                        ) : (
                          <kbd
                            key={`${shortcut.id}-key-${i}`}
                            style={{
                              fontFamily: "inherit",
                              fontSize: 11,
                              fontWeight: 600,
                              padding: "2px 6px",
                              borderRadius: 5,
                              border: "1px solid var(--border, rgba(128,128,128,0.3))",
                              background: "var(--surface, rgba(255,255,255,0.08))",
                              lineHeight: 1.3,
                            }}
                          >
                            {k}
                          </kbd>
                        )
                      )}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
};
