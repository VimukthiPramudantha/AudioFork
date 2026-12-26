import React, { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { IN_APP_SHORTCUTS } from "../../hooks/useInAppShortcuts";
import type {
  DeviceHotkey,
  HotkeyConfig,
  RoutingPreset,
} from "../../hooks/useGlobalHotkeys";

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

type RecordTarget =
  | { kind: "mic" }
  | { kind: "output" }
  | { kind: "routeAll" }
  | { kind: "device"; deviceId: string }
  | { kind: "preset"; presetId: string }
  | null;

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

const sectionLabelStyle: React.CSSProperties = {
  fontSize: 11,
  fontWeight: 600,
  textTransform: "uppercase",
  letterSpacing: "0.04em",
  opacity: 0.65,
  marginBottom: 8,
};

const cardStyle: React.CSSProperties = {
  padding: "8px 10px",
  borderRadius: 8,
  background: "var(--surface-2, rgba(128,128,128,0.06))",
  fontSize: 13,
};

const recordBtnStyle = (active: boolean): React.CSSProperties => ({
  fontSize: 12,
  padding: "4px 10px",
  borderRadius: 6,
  border: `1px solid ${active ? "var(--primary)" : "var(--border, rgba(128,128,128,0.3))"}`,
  background: "var(--surface, rgba(255,255,255,0.08))",
  color: "var(--text)",
  cursor: "pointer",
  minWidth: 110,
});

const inputStyle: React.CSSProperties = {
  fontSize: 12,
  padding: "4px 8px",
  borderRadius: 6,
  border: "1px solid var(--border, rgba(128,128,128,0.3))",
  background: "var(--surface, rgba(255,255,255,0.08))",
  color: "var(--text)",
};

export const HotkeysModal: React.FC<HotkeysModalProps> = ({ onClose }) => {
  const [micShortcut, setMicShortcut] = useState("");
  const [micTargets, setMicTargets] = useState<string[]>([]);
  const [outputShortcut, setOutputShortcut] = useState("");
  const [routeAllShortcut, setRouteAllShortcut] = useState("");
  const [routeAllTargetId, setRouteAllTargetId] = useState("");
  const [favoriteOutputs, setFavoriteOutputs] = useState<string[]>([]);
  const [deviceHotkeys, setDeviceHotkeys] = useState<DeviceHotkey[]>([]);
  const [routingPresets, setRoutingPresets] = useState<RoutingPreset[]>([]);
  const [outputDevices, setOutputDevices] = useState<SimpleAudioDevice[]>([]);
  const [inputDevices, setInputDevices] = useState<SimpleAudioDevice[]>([]);
  const [recording, setRecording] = useState<RecordTarget>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [savedSnapshot, setSavedSnapshot] = useState<string | null>(null);
  const [openSection, setOpenSection] = useState<"global" | "nav" | "actions" | null>("global");

  const toggleSection = (key: "global" | "nav" | "actions") =>
    setOpenSection((prev) => (prev === key ? null : key));

  const currentSnapshot = JSON.stringify({
    micMuteShortcut: micShortcut.trim() || null,
    micMuteTargets: [...micTargets].sort(),
    cycleOutputShortcut: outputShortcut.trim() || null,
    routeAllToDefaultShortcut: routeAllShortcut.trim() || null,
    routeAllTargetDeviceId: routeAllTargetId || null,
    favoriteOutputs: [...favoriteOutputs].sort(),
    deviceHotkeys: deviceHotkeys
      .filter((d) => d.shortcut.trim())
      .map((d) => ({ deviceId: d.deviceId, shortcut: d.shortcut.trim() })),
    routingPresets: routingPresets.map((p) => ({
      ...p,
      shortcut: p.shortcut?.trim() || null,
      routes: p.routes.filter((r) => r.processName.trim() && r.deviceId),
    })),
  });

  const isDirty = savedSnapshot !== null && currentSnapshot !== savedSnapshot;

  const handleCloseAttempt = () => {
    if (isDirty) {
      setOpenSection("global");
      setFeedback({ type: "err", text: "You have unsaved changes. Please save before closing." });
      return;
    }
    onClose();
  };

  const navShortcuts = IN_APP_SHORTCUTS.filter((s) => s.category === "Navigation");
  const actionShortcuts = IN_APP_SHORTCUTS.filter((s) => s.category === "Actions");

  useEffect(() => {
    invoke<HotkeyConfig>("get_hotkey_config")
      .then((cfg) => {
        const ms = cfg.micMuteShortcut ?? "";
        const mt = cfg.micMuteTargets ?? [];
        const os = cfg.cycleOutputShortcut ?? "";
        const rs = cfg.routeAllToDefaultShortcut ?? "";
        const rt = cfg.routeAllTargetDeviceId ?? "";
        const fo = cfg.favoriteOutputs ?? [];
        const dh = cfg.deviceHotkeys ?? [];
        const rp = cfg.routingPresets ?? [];
        setMicShortcut(ms);
        setMicTargets(mt);
        setOutputShortcut(os);
        setRouteAllShortcut(rs);
        setRouteAllTargetId(rt);
        setFavoriteOutputs(fo);
        setDeviceHotkeys(dh);
        setRoutingPresets(rp);
        setSavedSnapshot(
          JSON.stringify({
            micMuteShortcut: ms.trim() || null,
            micMuteTargets: [...mt].sort(),
            cycleOutputShortcut: os.trim() || null,
            routeAllToDefaultShortcut: rs.trim() || null,
            routeAllTargetDeviceId: rt || null,
            favoriteOutputs: [...fo].sort(),
            deviceHotkeys: dh
              .filter((d) => d.shortcut.trim())
              .map((d) => ({ deviceId: d.deviceId, shortcut: d.shortcut.trim() })),
            routingPresets: rp.map((p) => ({
              ...p,
              shortcut: p.shortcut?.trim() || null,
              routes: p.routes.filter((r) => r.processName.trim() && r.deviceId),
            })),
          })
        );
      })
      .catch(() => {});

    invoke<SimpleAudioDevice[]>("get_audio_devices")
      .then((list) => {
        setOutputDevices(
          list.filter((d) => d.deviceType === "render" && d.state === "Active")
        );
        setInputDevices(
          list.filter((d) => d.deviceType === "capture" && d.state === "Active")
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

      if (recording.kind === "mic") setMicShortcut(combo);
      else if (recording.kind === "output") setOutputShortcut(combo);
      else if (recording.kind === "routeAll") setRouteAllShortcut(combo);
      else if (recording.kind === "device") {
        setDeviceHotkeys((prev) => {
          const rest = prev.filter((d) => d.deviceId !== recording.deviceId);
          return [...rest, { deviceId: recording.deviceId, shortcut: combo }];
        });
      } else if (recording.kind === "preset") {
        setRoutingPresets((prev) =>
          prev.map((p) => (p.id === recording.presetId ? { ...p, shortcut: combo } : p))
        );
      }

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

  const toggleMicTarget = (id: string) => {
    setMicTargets((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
    setFeedback(null);
  };

  const getDeviceShortcut = (deviceId: string) =>
    deviceHotkeys.find((d) => d.deviceId === deviceId)?.shortcut ?? "";

  const clearDeviceShortcut = (deviceId: string) => {
    setDeviceHotkeys((prev) => prev.filter((d) => d.deviceId !== deviceId));
    setFeedback(null);
  };

  const addPreset = () => {
    const id = `preset-${Date.now()}`;
    const defaultDeviceId = outputDevices[0]?.id ?? "";
    setRoutingPresets((prev) => [
      ...prev,
      {
        id,
        name: `Preset ${prev.length + 1}`,
        shortcut: null,
        routes: defaultDeviceId ? [{ processName: "", deviceId: defaultDeviceId }] : [],
      },
    ]);
    setFeedback(null);
  };

  const removePreset = (id: string) => {
    setRoutingPresets((prev) => prev.filter((p) => p.id !== id));
    setFeedback(null);
  };

  const updatePresetName = (id: string, name: string) => {
    setRoutingPresets((prev) =>
      prev.map((p) => (p.id === id ? { ...p, name } : p))
    );
    setFeedback(null);
  };

  const addPresetRoute = (presetId: string) => {
    const defaultDeviceId = outputDevices[0]?.id ?? "";
    setRoutingPresets((prev) =>
      prev.map((p) =>
        p.id === presetId
          ? { ...p, routes: [...p.routes, { processName: "", deviceId: defaultDeviceId }] }
          : p
      )
    );
    setFeedback(null);
  };

  const updatePresetRoute = (
    presetId: string,
    index: number,
    patch: { processName?: string; deviceId?: string }
  ) => {
    setRoutingPresets((prev) =>
      prev.map((p) =>
        p.id === presetId
          ? {
              ...p,
              routes: p.routes.map((r, i) => (i === index ? { ...r, ...patch } : r)),
            }
          : p
      )
    );
    setFeedback(null);
  };

  const removePresetRoute = (presetId: string, index: number) => {
    setRoutingPresets((prev) =>
      prev.map((p) =>
        p.id === presetId
          ? { ...p, routes: p.routes.filter((_, i) => i !== index) }
          : p
      )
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
          micMuteTargets: micTargets,
          cycleOutputShortcut: outputShortcut.trim() || null,
          routeAllToDefaultShortcut: routeAllShortcut.trim() || null,
          routeAllTargetDeviceId: routeAllTargetId || null,
          favoriteOutputs,
          deviceHotkeys: deviceHotkeys.filter((d) => d.shortcut.trim()),
          routingPresets: routingPresets.map((p) => ({
            ...p,
            shortcut: p.shortcut?.trim() || null,
            routes: p.routes.filter((r) => r.processName.trim() && r.deviceId),
          })),
        } satisfies HotkeyConfig,
      });
      setSavedSnapshot(currentSnapshot);
      setFeedback({ type: "ok", text: "Global hotkeys saved & registered." });
    } catch (err) {
      setFeedback({ type: "err", text: String(err) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="settings-backdrop" onClick={handleCloseAttempt}>
      <div
        className="settings-modal hotkeys-modal"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: 560, width: "94%" }}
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
          <button
            className="icon-btn"
            onClick={handleCloseAttempt}
            title={isDirty ? "Save changes before closing" : "Close"}
          >
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        <div style={{ maxHeight: "72vh", overflowY: "auto", paddingRight: 4, display: "flex", flexDirection: "column", gap: 10 }}>
          {/* Global Hotkeys Section */}
          <div className="hk-accordion">
            <button
              type="button"
              className="hk-accordion-header"
              onClick={() => toggleSection("global")}
              aria-expanded={openSection === "global"}
            >
              <span style={{ ...sectionLabelStyle, marginBottom: 0 }}>Global Hotkeys (Works in Tray)</span>
              <span className={`material-symbols-outlined hk-chevron${openSection === "global" ? " is-open" : ""}`}>
                expand_more
              </span>
            </button>

            <div className={`hk-accordion-collapse${openSection === "global" ? " is-open" : ""}`}>
            <div className="hk-accordion-body" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {/* Mic Mute */}
              <div style={cardStyle}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 10,
                  }}
                >
                  <span>Toggle Mic Mute</span>
                  <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                    <button
                      type="button"
                      onClick={() =>
                        setRecording(recording?.kind === "mic" ? null : { kind: "mic" })
                      }
                      style={recordBtnStyle(recording?.kind === "mic")}
                    >
                      {recording?.kind === "mic"
                        ? "Press keys..."
                        : micShortcut || "Click to record"}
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
                {inputDevices.length > 0 && (
                  <div style={{ marginTop: 8, paddingTop: 6, borderTop: "1px solid var(--border, rgba(128,128,128,0.18))" }}>
                    <div style={{ fontSize: 11, opacity: 0.75, marginBottom: 4 }}>
                      Target Microphones (leave empty for default mic)
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                      {inputDevices.map((dev) => (
                        <label
                          key={dev.id}
                          style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, cursor: "pointer" }}
                        >
                          <input
                            type="checkbox"
                            checked={micTargets.includes(dev.id)}
                            onChange={() => toggleMicTarget(dev.id)}
                          />
                          <span>{dev.name}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Cycle Output */}
              <div
                style={{
                  ...cardStyle,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 10,
                }}
              >
                <span>Cycle Favorite Output Device</span>
                <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                  <button
                    type="button"
                    onClick={() =>
                      setRecording(recording?.kind === "output" ? null : { kind: "output" })
                    }
                    style={recordBtnStyle(recording?.kind === "output")}
                  >
                    {recording?.kind === "output"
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

              {/* Route All Apps */}
              <div style={cardStyle}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 10,
                  }}
                >
                  <span>Route All Apps</span>
                  <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                    <button
                      type="button"
                      onClick={() =>
                        setRecording(
                          recording?.kind === "routeAll" ? null : { kind: "routeAll" }
                        )
                      }
                      style={recordBtnStyle(recording?.kind === "routeAll")}
                    >
                      {recording?.kind === "routeAll"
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
                <div style={{ marginTop: 8, display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ fontSize: 11, opacity: 0.75 }}>Target output:</span>
                  <select
                    value={routeAllTargetId}
                    onChange={(e) => {
                      setRouteAllTargetId(e.target.value);
                      setFeedback(null);
                    }}
                    style={{ ...inputStyle, flex: 1 }}
                  >
                    <option value="">Default Output Device</option>
                    {outputDevices.map((dev) => (
                      <option key={dev.id} value={dev.id}>
                        {dev.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Favorite Outputs + Per-Device Output Hotkeys */}
              {outputDevices.length > 0 && (
                <div style={cardStyle}>
                  <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 6, opacity: 0.85 }}>
                    Output Devices (Favorite Cycle &amp; Direct Hotkeys)
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    {outputDevices.map((dev) => {
                      const shortcut = getDeviceShortcut(dev.id);
                      const isRec =
                        recording?.kind === "device" && recording.deviceId === dev.id;
                      return (
                        <div
                          key={dev.id}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 8,
                            fontSize: 12,
                          }}
                        >
                          <label
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 8,
                              cursor: "pointer",
                              minWidth: 0,
                              flex: 1,
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={favoriteOutputs.includes(dev.id)}
                              onChange={() => toggleFavorite(dev.id)}
                            />
                            <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                              {dev.name}
                            </span>
                          </label>
                          <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
                            <button
                              type="button"
                              onClick={() =>
                                setRecording(
                                  isRec ? null : { kind: "device", deviceId: dev.id }
                                )
                              }
                              style={{ ...recordBtnStyle(isRec), minWidth: 96, padding: "3px 8px", fontSize: 11 }}
                            >
                              {isRec ? "Press keys..." : shortcut || "Set hotkey"}
                            </button>
                            {shortcut && (
                              <button
                                type="button"
                                className="icon-btn"
                                title="Clear"
                                onClick={() => clearDeviceShortcut(dev.id)}
                              >
                                <span className="material-symbols-outlined" style={{ fontSize: 15 }}>
                                  close
                                </span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Routing Presets */}
              <div style={cardStyle}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    marginBottom: routingPresets.length > 0 ? 8 : 0,
                  }}
                >
                  <span style={{ fontSize: 12, fontWeight: 600, opacity: 0.85 }}>
                    Routing Presets (App → Output)
                  </span>
                  <button
                    type="button"
                    onClick={addPreset}
                    style={{
                      fontSize: 11,
                      fontWeight: 600,
                      padding: "3px 9px",
                      borderRadius: 6,
                      border: "1px solid var(--border, rgba(128,128,128,0.3))",
                      background: "var(--surface, rgba(255,255,255,0.08))",
                      color: "var(--text)",
                      cursor: "pointer",
                    }}
                  >
                    + Add Preset
                  </button>
                </div>

                {routingPresets.map((preset) => {
                  const isRec =
                    recording?.kind === "preset" && recording.presetId === preset.id;
                  return (
                    <div
                      key={preset.id}
                      style={{
                        marginTop: 8,
                        padding: 8,
                        borderRadius: 7,
                        border: "1px solid var(--border, rgba(128,128,128,0.2))",
                        background: "var(--surface, rgba(255,255,255,0.03))",
                      }}
                    >
                      <div style={{ display: "flex", gap: 6, alignItems: "center", marginBottom: 6 }}>
                        <input
                          type="text"
                          value={preset.name}
                          onChange={(e) => updatePresetName(preset.id, e.target.value)}
                          placeholder="Preset name"
                          style={{ ...inputStyle, flex: 1, fontWeight: 600 }}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setRecording(
                              isRec ? null : { kind: "preset", presetId: preset.id }
                            )
                          }
                          style={{ ...recordBtnStyle(isRec), minWidth: 96, padding: "3px 8px", fontSize: 11 }}
                        >
                          {isRec ? "Press keys..." : preset.shortcut || "Set hotkey"}
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          title="Delete preset"
                          onClick={() => removePreset(preset.id)}
                        >
                          <span className="material-symbols-outlined" style={{ fontSize: 16 }}>
                            delete
                          </span>
                        </button>
                      </div>

                      {preset.routes.map((route, idx) => (
                        <div
                          key={`${preset.id}-route-${idx}`}
                          style={{ display: "flex", gap: 6, alignItems: "center", marginTop: 4 }}
                        >
                          <input
                            type="text"
                            value={route.processName}
                            onChange={(e) =>
                              updatePresetRoute(preset.id, idx, {
                                processName: e.target.value,
                              })
                            }
                            placeholder="App (e.g. discord, spotify)"
                            style={{ ...inputStyle, flex: 1 }}
                          />
                          <span style={{ fontSize: 11, opacity: 0.6 }}>→</span>
                          <select
                            value={route.deviceId}
                            onChange={(e) =>
                              updatePresetRoute(preset.id, idx, {
                                deviceId: e.target.value,
                              })
                            }
                            style={{ ...inputStyle, flex: 1 }}
                          >
                            {outputDevices.map((dev) => (
                              <option key={dev.id} value={dev.id}>
                                {dev.name}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            className="icon-btn"
                            title="Remove route"
                            onClick={() => removePresetRoute(preset.id, idx)}
                          >
                            <span className="material-symbols-outlined" style={{ fontSize: 15 }}>
                              close
                            </span>
                          </button>
                        </div>
                      ))}

                      <button
                        type="button"
                        onClick={() => addPresetRoute(preset.id)}
                        style={{
                          marginTop: 6,
                          fontSize: 11,
                          background: "transparent",
                          border: "none",
                          color: "var(--primary)",
                          cursor: "pointer",
                          padding: 0,
                          fontWeight: 600,
                        }}
                      >
                        + Add app route
                      </button>
                    </div>
                  );
                })}
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 4 }}>
                <button
                  className="action_has has_saved"
                  aria-label="save"
                  type="button"
                  onClick={handleSave}
                  disabled={saving}
                  title={saving ? "Saving..." : "Save Global Hotkeys"}
                  style={{
                    opacity: saving ? 0.7 : 1,
                    background: "transparent",
                    color: isDirty ? "rgb(239, 68, 68)" : "rgb(16, 185, 129)",
                    borderColor: isDirty ? "rgb(239, 68, 68)" : "rgb(16, 185, 129)",
                  }}
                >
                  <svg
                    aria-hidden="true"
                    xmlns="http://www.w3.org/2000/svg"
                    width="20"
                    height="20"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    strokeWidth="2"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    fill="none"
                  >
                    <path
                      d="m19,21H5c-1.1,0-2-.9-2-2V5c0-1.1.9-2,2-2h11l5,5v11c0,1.1-.9,2-2,2Z"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      data-path="box"
                    ></path>
                    <path
                      d="M7 3L7 8L15 8"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      data-path="line-top"
                    ></path>
                    <path
                      d="M17 20L17 13L7 13L7 20"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      data-path="line-bottom"
                    ></path>
                  </svg>
                </button>
                {isDirty && !feedback && (
                  <span style={{ fontSize: 12, color: "rgb(245, 158, 11)" }}>
                    Unsaved changes
                  </span>
                )}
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
          </div>

          {/* In-App Shortcuts Reference */}
          {[
            { key: "nav" as const, label: "In-App Navigation", items: navShortcuts },
            { key: "actions" as const, label: "Quick Actions & Utilities", items: actionShortcuts },
          ].map((group) => (
            <div key={group.key} className="hk-accordion">
              <button
                type="button"
                className="hk-accordion-header"
                onClick={() => toggleSection(group.key)}
                aria-expanded={openSection === group.key}
              >
                <span style={{ ...sectionLabelStyle, marginBottom: 0 }}>{group.label}</span>
                <span className={`material-symbols-outlined hk-chevron${openSection === group.key ? " is-open" : ""}`}>
                  expand_more
                </span>
              </button>
              <div className={`hk-accordion-collapse${openSection === group.key ? " is-open" : ""}`}>
              <div className="hk-accordion-body" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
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
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
