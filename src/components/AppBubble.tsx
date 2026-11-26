import React, { useState } from "react";
import { AppSession, AudioDevice } from "../types/audio";

interface AppBubbleProps {
  session: AppSession;
  devices: AudioDevice[];
  accentColor?: string;
  positionStyle?: React.CSSProperties;
  isOrbiting?: boolean;
  onRoute: (pid: number, deviceId: string) => void;
  onVolumeChange: (pid: number, volume: number) => void;
  onToggleMute: (pid: number, currentMuted: boolean) => void;
}

export const AppBubble: React.FC<AppBubbleProps> = ({
  session,
  devices,
  accentColor = "#0096c7",
  positionStyle,
  isOrbiting = false,
  onRoute,
  onVolumeChange,
  onToggleMute,
}) => {
  const [showPopup, setShowPopup] = useState(false);

  const initials = session.appName
    .split(/[\s.-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || "")
    .join("") || "AP";

  const handleDragStart = (e: React.DragEvent) => {
    e.dataTransfer.setData("text/plain", String(session.pid));
    e.dataTransfer.effectAllowed = "move";
  };

  return (
    <div
      className={`app-bubble-wrapper ${isOrbiting ? "orbiting" : "tray-item"}`}
      style={positionStyle}
      draggable
      onDragStart={handleDragStart}
      onMouseEnter={() => setShowPopup(true)}
      onMouseLeave={() => setShowPopup(false)}
      title={`${session.appName} (PID ${session.pid}) — Drag to route`}
    >
      <div
        className={`app-bubble-circle ${session.state === "Active" ? "playing" : "idle"} ${
          session.isMuted ? "muted" : ""
        }`}
        style={{ borderColor: accentColor }}
        onClick={(e) => {
          e.stopPropagation();
          setShowPopup((prev) => !prev);
        }}
      >
        <span className="app-bubble-initials" style={{ color: accentColor }}>
          {initials}
        </span>

        {session.state === "Active" && !session.isMuted && (
          <span className="app-playing-bars" aria-hidden="true">
            <span style={{ backgroundColor: accentColor }} />
            <span style={{ backgroundColor: accentColor }} />
            <span style={{ backgroundColor: accentColor }} />
          </span>
        )}

        {session.isMuted && <span className="app-muted-dot" title="Muted" />}
      </div>

      <span className="app-bubble-label" style={{ borderColor: `${accentColor}40`, color: accentColor }}>
        {session.appName}
      </span>

      {showPopup && (
        <div
          className={`app-popup-inspector ${isOrbiting ? "popup-down" : "popup-up"}`}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="popup-header">
            <span className="popup-title">{session.appName}</span>
            <span className="popup-pid">PID {session.pid}</span>
          </div>

          <div className="popup-volume-row">
            <div className="popup-volume-labels">
              <span>Stream Volume</span>
              <span className="popup-volume-val">
                {session.isMuted ? "Muted" : `${Math.round(session.volume * 100)}%`}
              </span>
            </div>
            <div className="popup-slider-controls">
              <button
                className={`popup-mute-btn ${session.isMuted ? "is-muted" : ""}`}
                onClick={() => onToggleMute(session.pid, session.isMuted)}
                title={session.isMuted ? "Unmute" : "Mute"}
              >
                {session.isMuted ? "🔇" : "🔊"}
              </button>
              <input
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={session.volume}
                onChange={(e) => onVolumeChange(session.pid, parseFloat(e.target.value))}
                className="popup-range"
              />
            </div>
          </div>

          <div className="popup-route-row">
            <label>Route to:</label>
            <select
              value={session.currentDeviceId || ""}
              onChange={(e) => {
                if (e.target.value) {
                  onRoute(session.pid, e.target.value);
                }
              }}
              className="popup-select"
            >
              <option value="" disabled>
                Default Device
              </option>
              {devices.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} {d.isDefault ? "(Default)" : ""}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}
    </div>
  );
};
