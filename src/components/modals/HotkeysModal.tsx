import React from "react";
import { IN_APP_SHORTCUTS } from "../../hooks/useInAppShortcuts";

interface HotkeysModalProps {
  onClose: () => void;
}

export const HotkeysModal: React.FC<HotkeysModalProps> = ({ onClose }) => {
  const navShortcuts = IN_APP_SHORTCUTS.filter((s) => s.category === "Navigation");
  const actionShortcuts = IN_APP_SHORTCUTS.filter((s) => s.category === "Actions");

  return (
    <div className="settings-backdrop" onClick={onClose}>
      <div
        className="settings-modal"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: 480, width: "92%" }}
      >
        <div className="settings-modal-header">
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span
              className="material-symbols-outlined"
              style={{ color: "var(--primary)", fontSize: 20 }}
            >
              keyboard
            </span>
            <span className="settings-modal-title">HotKeys</span>
          </div>
          <button className="icon-btn" onClick={onClose} title="Close">
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        <div style={{ maxHeight: "65vh", overflowY: "auto", paddingRight: 4 }}>
          {[
            { label: "In-App Navigation", items: navShortcuts },
            { label: "Quick Actions & Utilities", items: actionShortcuts },
          ].map((group, groupIdx) => (
            <div key={group.label} style={{ marginTop: groupIdx > 0 ? 16 : 0 }}>
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  textTransform: "uppercase",
                  letterSpacing: "0.04em",
                  opacity: 0.65,
                  marginBottom: 8,
                }}
              >
                {group.label}
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {group.items.map((shortcut) => (
                  <div
                    key={shortcut.id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 12,
                      fontSize: 13,
                      padding: "6px 8px",
                      borderRadius: 8,
                      background: "var(--surface-2, rgba(128,128,128,0.06))",
                    }}
                  >
                    <span style={{ opacity: 0.9 }}>{shortcut.description}</span>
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
                            style={{ fontSize: 11, opacity: 0.6 }}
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
                              padding: "2px 7px",
                              borderRadius: 5,
                              border: "1px solid var(--border, rgba(128,128,128,0.3))",
                              background: "var(--surface, rgba(255,255,255,0.08))",
                              lineHeight: 1.35,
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
      </div>
    </div>
  );
};
