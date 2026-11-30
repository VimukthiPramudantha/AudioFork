import React from "react";
import { AppSession, AudioDevice } from "../types/audio";

interface ActiveAppsSectionProps {
  sessions: AppSession[];
  playbackDevices: AudioDevice[];
  onVolumeChange: (pid: number, volume: number) => void;
  onToggleMute: (pid: number, currentMuted: boolean) => void;
  onStartDrag: (session: AppSession, clientX: number, clientY: number) => void;
  onRoute: (pid: number, deviceId: string) => void;
  draggingSession: AppSession | null;
}

/** Returns initials for an app name */
function initials(name: string): string {
  return (
    name
      .split(/[\s.\-_]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || "")
      .join("") || "AP"
  );
}

/** Deterministic background colour from string */
const COLORS = [
  "#0058bc","#4c4aca","#006b27","#d97706","#0096c7","#8b5cf6",
  "#059669","#dc2626","#7c3aed","#2563eb",
];
function colorFor(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return COLORS[h % COLORS.length];
}

function sliderBg(value: number, color = "#0058bc"): string {
  return `linear-gradient(to right, ${color} ${value * 100}%, #e3e2e7 ${value * 100}%)`;
}

export const ActiveAppsSection: React.FC<ActiveAppsSectionProps> = ({
  sessions,
  playbackDevices,
  onVolumeChange,
  onToggleMute,
  onStartDrag,
  onRoute,
  draggingSession,
}) => {
  const activeSessions = sessions.filter((s) => s.state === "Active");

  const handlePointerDown = (e: React.PointerEvent, session: AppSession) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;

    const onMove = (ev: PointerEvent) => {
      if (Math.hypot(ev.clientX - startX, ev.clientY - startY) > 6) {
        cleanup();
        onStartDrag(session, ev.clientX, ev.clientY);
      }
    };
    const onUp = () => cleanup();
    const cleanup = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  return (
    <section className="section-card">
      {/* Header */}
      <div className="section-header">
        <div className="section-header-left">
          <div className="section-icon primary">
            <span className="material-symbols-outlined">apps</span>
          </div>
          <div>
            <div className="section-title">Active Apps</div>
            <div className="section-subtitle">Applications currently producing audio</div>
          </div>
        </div>
        <div className="section-header-right">
          <span className="badge badge-primary">{activeSessions.length} Playing</span>
          <button className="icon-btn" title="Mute all apps">
            <span className="material-symbols-outlined">volume_off</span>
          </button>
          <button className="icon-btn" title="Filter">
            <span className="material-symbols-outlined">filter_list</span>
          </button>
        </div>
      </div>

      {/* Drag hint */}
      <div className="drag-hint">
        <span className="material-symbols-outlined">drag_indicator</span>
        Drag any app card onto an output endpoint to route its audio
      </div>

      {/* App list */}
      <div className="app-list">
        {sessions.length === 0 ? (
          <div style={{ padding: "24px", textAlign: "center", color: "var(--text-muted)", fontSize: 12 }}>
            No active audio sessions found
          </div>
        ) : (
          sessions.map((session) => {
            const color = colorFor(session.appName);
            const vol = session.volume ?? 0;
            const pct = Math.round(vol * 100);
            const routedDevice = playbackDevices.find(
              (d) => d.id === session.currentDeviceId
            );
            const isDragging = draggingSession?.pid === session.pid;

            return (
              <div
                key={session.pid}
                className={`app-card${isDragging ? " dragging" : ""}`}
                onPointerDown={(e) => handlePointerDown(e, session)}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData("text/plain", String(session.pid));
                  e.dataTransfer.effectAllowed = "move";
                }}
              >
                {/* Top row: icon + name + VU bars */}
                <div className="app-card-top">
                  <div
                    className="app-icon-wrap initials"
                    style={{ background: color }}
                  >
                    {session.icon ? (
                      <img src={session.icon} alt={session.appName} draggable={false} />
                    ) : (
                      initials(session.appName)
                    )}
                  </div>

                  <div className="app-card-info">
                    <div className="app-card-name-row">
                      <span className="app-card-name">{session.appName}</span>
                      <span className="format-badge">
                        PID {session.pid}
                      </span>
                      {session.state === "Active" && !session.isMuted && (
                        <div className="vu-mini" style={{ marginLeft: "auto" }}>
                          {[8, 12, 6, 10].map((h, i) => (
                            <span
                              key={i}
                              style={{ height: h, background: color }}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="app-card-sub">{session.processName}</div>
                  </div>
                </div>

                {/* Routed-to row */}
                <div className={`app-routed-row${!routedDevice ? " unassigned" : ""}`}>
                  <div className="app-routed-left">
                    <span className="material-symbols-outlined">near_me</span>
                    <span>Routed to:</span>
                    <span className="app-routed-device">
                      {routedDevice ? routedDevice.name : "System Default"}
                    </span>
                  </div>
                  {/* Route-to selector */}
                  <select
                    className="btn-set-default"
                    value={session.currentDeviceId || ""}
                    onChange={(e) => {
                      if (e.target.value) onRoute(session.pid, e.target.value);
                    }}
                    style={{ cursor: "pointer" }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <option value="">Set Default</option>
                    {playbackDevices.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}{d.isDefault ? " ✓" : ""}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Volume row */}
                <div className="vol-row">
                  <button
                    className={`mute-btn${session.isMuted ? " is-muted" : ""}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleMute(session.pid, session.isMuted);
                    }}
                    title={session.isMuted ? "Unmute" : "Mute"}
                  >
                    <span className="material-symbols-outlined">
                      {session.isMuted ? "volume_off" : "volume_down"}
                    </span>
                  </button>

                  <input
                    type="range"
                    min={0} max={1} step={0.01}
                    value={vol}
                    style={{ background: sliderBg(vol, color), flex: 1 }}
                    onChange={(e) => {
                      e.stopPropagation();
                      onVolumeChange(session.pid, parseFloat(e.target.value));
                    }}
                    onClick={(e) => e.stopPropagation()}
                  />

                  <span className="vol-pct">{session.isMuted ? "Muted" : `${pct}%`}</span>

                  <span className="material-symbols-outlined" style={{ fontSize: 15, color: "var(--text-secondary)", cursor: "pointer" }}>
                    volume_up
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
};
