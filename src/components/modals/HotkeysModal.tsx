import React, { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { IN_APP_SHORTCUTS } from "../../hooks/useInAppShortcuts";
import type { HotkeyConfig } from "../../hooks/useGlobalHotkeys";

interface HotkeysModalProps {
  onClose: () => void;
}

interface SimpleAudioDevice {
  id: string;
  name: string;
  deviceType: string;
  state: string;
  isDefault: boolean;
}

type RecordTarget = "mic" | "output" | "routeAll" | null;

function formatKeyEvent(e: KeyboardEvent): string | null {
  const ignored = ["Control", "Shift", "Alt", "Meta"];
  if (ignored.includes(e.key)) return null;

  const parts: string[] = [];
  if (e.ctrlKey) parts.push("Ctrl");
  if (e.altKey) parts.push("Alt");
  if (e.shiftKey) parts.push("Shift");
  if (e.metaKey) parts.push("Super");

  let key = e.key;
  if (key === " ") key = "Space";
  else if (key.length === 1) key = key.toUpperCase();
  else if (key.startsWith("Arrow")) key = key.replace("Arrow", "");

  if (parts.length === 0 && !/^F\d{1,2}$/.test(key)) {
    return null;
  }

  parts.push(key);
  return parts.join("+");
}

export const HotkeysModal: React.FC<HotkeysModalProps> = ({ onClose }) => {
  const [micShortcut, setMicShortcut] = useState<string>("");
  const [outputShortcut, setOutputShortcut] = useState<string>("");
  const [routeAllShortcut, setRouteAllShortcut] = useState<string>("");
  const [favoriteOutputs, setFavoriteOutputs] = useState<string[]>([]);
  const [outputDevices, setOutputDevices] = useState<SimpleAudioDevice[]>([]);
  const [recording, setRecording] = useState<RecordTarget>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const navShortcuts = IN_APP_SHORTCUTS.filter((s) => s.category === "Navigation");
  const actionShortcuts = IN_APP_SHORTCUTS.filter((s) => s.category === "Actions");

  useEffect(() => {
    invoke<HotkeyConfig>("get_hotkey_config")
      .then((cfg) => {
        setMicShortcut(cfg.micMuteShortcut ?? "");
        setOutputShortcut(cfg.cycleOutputShortcut ?? "");
        setRouteAllShortcut(cfg.routeAllToDefaultShortcut ?? "");
        setFavoriteOutputs(cfg.favoriteOutputs ?? []);
      })
      .catch(() => {});

    invoke<SimpleAudioDevice[]>("get_audio_devices")
      .then((list) => {
        setOutputDevices(
          list.filter((d) => d.deviceType === "render" && d.state === "Active")
        );
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!recording) return;
    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === "Escape") {
        setRecording(null);
        return;
      }
      const combo = formatKeyEvent(e);
      if (!combo) return;
      if (recording === "mic") setMicShortcut(combo);
      if (recording === "output") setOutputShortcut(combo);
      if (recording === "routeAll") setRouteAllShortcut(combo);
      setRecording(null);
      setFeedback(null);
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [recording]);

  const toggleFavorite = (id: string) => {
    setFavoriteOutputs((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
    setFeedback(null);
  };

  const handleSave = async () => {
    setSaving(true);
    setFeedback(null);
    try {
      await invoke("save_hotkey_config", {
        config: {
          micMuteShortcut: micShortcut.trim() || null,
          cycleOutputShortcut: outputShortcut.trim() || null,
          routeAllToDefaultShortcut: routeAllShortcut.trim() || null,
          favoriteOutputs,
        } satisfies HotkeyConfig,
      });
      setFeedback({ type: "ok", text: "Global hotkeys saved & registered." });
    } catch (err) {
      setFeedback({ type: "err", text: String(err) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="settings-backdrop" onClick={onClose}>
      <div
        className="settings-modal"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: 500, width: "92%" }}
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

        <div style={{ maxHeight: "70vh", overflowY: "auto", paddingRight: 4 }}>
          {/* Global Hotkeys Section */}
          <div>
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
              Global Hotkeys (Works in Tray)
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 10,
                  padding: "8px 10px",
                  borderRadius: 8,
                  background: "var(--surface-2, rgba(128,128,128,0.06))",
                  fontSize: 13,
                }}
              >
                <span>Toggle Default Mic Mute</span>
                <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                  <button
                    type="button"
                    onClick={() => setRecording(recording === "mic" ? null : "mic")}
                    style={{
                      fontSize: 12,
                      padding: "4px 10px",
                      borderRadius: 6,
                      border: `1px solid ${recording === "mic" ? "var(--primary)" : "var(--border, rgba(128,128,128,0.3))"}`,
                      background: "var(--surface, rgba(255,255,255,0.08))",
                      color: "var(--text)",
                      cursor: "pointer",
                      minWidth: 110,
                    }}
                  >
                    {recording === "mic" ? "Press keys..." : micShortcut || "Click to record"}
                  </button>
                  {micShortcut && (
                    <button
                      type="button"
                      className="icon-btn"
                      title="Clear"
                      onClick={() => {
                        setMicShortcut("");
                        setFeedback(null);
                      }}
                    >
                      <span className="material-symbols-outlined" style={{ fontSize: 16 }}>
                        close
                      </span>
                    </button>
                  )}
                </div>
              </div>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 10,
                  padding: "8px 10px",
                  borderRadius: 8,
                  background: "var(--surface-2, rgba(128,128,128,0.06))",
                  fontSize: 13,
                }}
              >
                <span>Cycle Favorite Output Device</span>
                <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                  <button
                    type="button"
                    onClick={() => setRecording(recording === "output" ? null : "output")}
                    style={{
                      fontSize: 12,
                      padding: "4px 10px",
                      borderRadius: 6,
                      border: `1px solid ${recording === "output" ? "var(--primary)" : "var(--border, rgba(128,128,128,0.3))"}`,
                      background: "var(--surface, rgba(255,255,255,0.08))",
                      color: "var(--text)",
                      cursor: "pointer",
                      minWidth: 110,
                    }}
                  >
                    {recording === "output"
                      ? "Press keys..."
                      : outputShortcut || "Click to record"}
                  </button>
                  {outputShortcut && (
                    <button
                      type="button"
                      className="icon-btn"
                      title="Clear"
                      onClick={() => {
                        setOutputShortcut("");
                        setFeedback(null);
                      }}
                    >
                      <span className="material-symbols-outlined" style={{ fontSize: 16 }}>
                        close
                      </span>
                    </button>
                  )}
                </div>
              </div>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 10,
                  padding: "8px 10px",
                  borderRadius: 8,
                  background: "var(--surface-2, rgba(128,128,128,0.06))",
                  fontSize: 13,
                }}
              >
                <span>Route All Apps to Default Output</span>
                <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                  <button
                    type="button"
                    onClick={() => setRecording(recording === "routeAll" ? null : "routeAll")}
                    style={{
                      fontSize: 12,
                      padding: "4px 10px",
                      borderRadius: 6,
                      border: `1px solid ${recording === "routeAll" ? "var(--primary)" : "var(--border, rgba(128,128,128,0.3))"}`,
                      background: "var(--surface, rgba(255,255,255,0.08))",
                      color: "var(--text)",
                      cursor: "pointer",
                      minWidth: 110,
                    }}
                  >
                    {recording === "routeAll"
                      ? "Press keys..."
                      : routeAllShortcut || "Click to record"}
                  </button>
                  {routeAllShortcut && (
                    <button
                      type="button"
                      className="icon-btn"
                      title="Clear"
                      onClick={() => {
                        setRouteAllShortcut("");
                        setFeedback(null);
                      }}
                    >
                      <span className="material-symbols-outlined" style={{ fontSize: 16 }}>
                        close
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {outputDevices.length > 0 && (
                <div
                  style={{
                    padding: "8px 10px",
                    borderRadius: 8,
                    background: "var(--surface-2, rgba(128,128,128,0.06))",
                  }}
                >
                  <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 6, opacity: 0.85 }}>
                    Favorite Outputs (leave empty to cycle all active outputs)
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                    {outputDevices.map((dev) => (
                      <label
                        key={dev.id}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                          fontSize: 12,
                          cursor: "pointer",
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={favoriteOutputs.includes(dev.id)}
                          onChange={() => toggleFavorite(dev.id)}
                        />
                        <span>{dev.name}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 2 }}>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving}
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    padding: "6px 14px",
                    borderRadius: 7,
                    border: "none",
                    background: "var(--primary)",
                    color: "#fff",
                    cursor: saving ? "default" : "pointer",
                    opacity: saving ? 0.7 : 1,
                  }}
                >
                  {saving ? "Saving..." : "Save Global Hotkeys"}
                </button>
                {feedback && (
                  <span
                    style={{
                      fontSize: 12,
                      color: feedback.type === "ok" ? "rgb(16, 185, 129)" : "rgb(239, 68, 68)",
                    }}
                  >
                    {feedback.text}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* In-App Shortcuts Reference */}
          {[
            { label: "In-App Navigation", items: navShortcuts },
            { label: "Quick Actions & Utilities", items: actionShortcuts },
          ].map((group) => (
            <div key={group.label} style={{ marginTop: 18 }}>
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
