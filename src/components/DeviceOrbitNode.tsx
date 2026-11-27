import React, { useState } from "react";
import { AudioDevice, AppSession } from "../types/audio";
import { AppBubble } from "./AppBubble";

interface DeviceOrbitNodeProps {
  device: AudioDevice;
  assignedSessions: AppSession[];
  allPlaybackDevices: AudioDevice[];
  accentColor: string;
  isHoveredDropTarget?: boolean;
  onSetDefault: (deviceId: string) => void;
  onDeviceVolumeChange?: (deviceId: string, volume: number) => void;
  onDeviceToggleMute?: (deviceId: string, currentMuted: boolean) => void;
  onRouteApp: (pid: number, deviceId: string) => void;
  onAppVolumeChange: (pid: number, volume: number) => void;
  onAppToggleMute: (pid: number, currentMuted: boolean) => void;
  onStartAppDrag?: (session: AppSession, clientX: number, clientY: number) => void;
}

const ORBIT_POSITIONS: React.CSSProperties[] = [
  { top: "-14px", left: "24px" },
  { top: "-10px", right: "24px" },
  { top: "50%", right: "-22px", transform: "translateY(-50%)" },
  { bottom: "4px", right: "18px" },
  { bottom: "4px", left: "18px" },
  { top: "50%", left: "-22px", transform: "translateY(-50%)" },
];

export const DeviceOrbitNode: React.FC<DeviceOrbitNodeProps> = ({
  device,
  assignedSessions,
  allPlaybackDevices,
  accentColor,
  isHoveredDropTarget = false,
  onSetDefault,
  onDeviceVolumeChange,
  onDeviceToggleMute,
  onRouteApp,
  onAppVolumeChange,
  onAppToggleMute,
  onStartAppDrag,
}) => {
  const [isDragOver, setIsDragOver] = useState(false);
  const [showPopup, setShowPopup] = useState(false);

  const volumePct = device.volume !== undefined && device.volume !== null ? Math.round(device.volume * 100) : 100;
  const circumference = 289; // 2 * pi * 46
  const dashOffset = circumference - (circumference * volumePct) / 100;

  const handleDragEnter = (e: React.DragEvent) => {
    if (device.deviceType !== "render" || device.state !== "Active") return;
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragOver = (e: React.DragEvent) => {
    if (device.deviceType !== "render" || device.state !== "Active") return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (!isDragOver) setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (device.deviceType !== "render" || device.state !== "Active") return;
    const pidStr = e.dataTransfer.getData("text/plain");
    const pid = parseInt(pidStr, 10);
    if (!isNaN(pid)) {
      onRouteApp(pid, device.id);
    }
  };

  const getDeviceIcon = () => {
    if (device.deviceType === "capture") return "🎙️";
    const nameLower = device.name.toLowerCase();
    if (nameLower.includes("headphone") || nameLower.includes("headset")) return "🎧";
    if (nameLower.includes("speaker")) return "🔊";
    if (nameLower.includes("hdmi") || nameLower.includes("digital")) return "🖥️";
    return "🔈";
  };

  return (
    <div
      className={`device-orbit-node ${device.state !== "Active" ? "inactive" : ""}`}
      data-drop-device-id={device.deviceType === "render" && device.state === "Active" ? device.id : undefined}
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Outer Dashed Orbital Ring */}
      <div
        className={`orbital-ring ${isDragOver || isHoveredDropTarget ? "drag-over" : ""}`}
        style={{
          borderColor: isDragOver || isHoveredDropTarget ? accentColor : `${accentColor}55`,
          backgroundColor: isDragOver || isHoveredDropTarget ? `${accentColor}15` : "transparent",
        }}
      >
        {/* Orbiting Assigned App Bubbles */}
        {assignedSessions.map((session, idx) => {
          const pos = ORBIT_POSITIONS[idx % ORBIT_POSITIONS.length];
          return (
            <AppBubble
              key={session.pid}
              session={session}
              devices={allPlaybackDevices}
              accentColor={accentColor}
              positionStyle={pos}
              isOrbiting
              onRoute={onRouteApp}
              onVolumeChange={onAppVolumeChange}
              onToggleMute={onAppToggleMute}
              onStartDrag={onStartAppDrag}
            />
          );
        })}

        {/* Central Device Core Circle */}
        <div
          className={`device-core-circle ${device.isDefault ? "is-default" : ""}`}
          style={{
            borderColor: accentColor,
            boxShadow: device.isDefault
              ? `0 0 0 4px ${accentColor}22, 0 8px 24px ${accentColor}28`
              : `0 4px 16px ${accentColor}18`,
          }}
          onClick={() => setShowPopup((prev) => !prev)}
          title={`${device.name} — Click to inspect`}
        >
          {/* Radial Volume Meter SVG */}
          <svg className="radial-meter-svg" viewBox="0 0 100 100">
            <circle
              cx="50"
              cy="50"
              r="46"
              fill="transparent"
              stroke="#e2e8f0"
              strokeWidth="4"
            />
            <circle
              cx="50"
              cy="50"
              r="46"
              fill="transparent"
              stroke={device.isMuted ? "#94a3b8" : accentColor}
              strokeWidth="4"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              strokeLinecap="round"
            />
          </svg>

          <div className="device-core-icon" style={{ backgroundColor: `${accentColor}15` }}>
            <span>{getDeviceIcon()}</span>
          </div>

          <span className="device-core-name">{device.name}</span>
          <span className="device-core-vol" style={{ color: accentColor }}>
            {device.isMuted ? "Muted" : `${volumePct}%`}
          </span>

          {device.isDefault ? (
            <span
              className="device-core-badge"
              style={{ backgroundColor: `${accentColor}18`, color: accentColor, borderColor: `${accentColor}40` }}
            >
              Default
            </span>
          ) : (
            <span className="device-core-state">{device.state}</span>
          )}
        </div>
      </div>

      {/* Caption Below Orbit */}
      <div className="device-orbit-caption">
        <h3 title={device.name}>{device.name}</h3>
        <p style={{ color: accentColor }}>
          {device.deviceType === "render"
            ? `${assignedSessions.length} app${assignedSessions.length === 1 ? "" : "s"} routed`
            : "Input / Microphone"}
        </p>
      </div>

      {/* Floating Device Inspector Popup */}
      {showPopup && (
        <div className="device-popup-inspector" onClick={(e) => e.stopPropagation()}>
          <div className="popup-header">
            <div className="popup-title-group">
              <span className="popup-dot" style={{ backgroundColor: accentColor }} />
              <span className="popup-title">{device.name}</span>
            </div>
            <button
              className="popup-close-btn"
              onClick={() => setShowPopup(false)}
              title="Close"
            >
              ✕
            </button>
          </div>

          {device.state === "Active" && device.volume !== undefined && device.volume !== null && (
            <div className="popup-volume-row">
              <div className="popup-volume-labels">
                <span>Device Level</span>
                <span className="popup-volume-val" style={{ color: accentColor }}>
                  {device.isMuted ? "Muted" : `${volumePct}%`}
                </span>
              </div>
              <div className="popup-slider-controls">
                {onDeviceToggleMute && (
                  <button
                    className={`popup-mute-btn ${device.isMuted ? "is-muted" : ""}`}
                    onClick={() => onDeviceToggleMute(device.id, !!device.isMuted)}
                    title={device.isMuted ? "Unmute" : "Mute"}
                  >
                    {device.isMuted ? "🔇" : "🔊"}
                  </button>
                )}
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.01"
                  value={device.volume}
                  onChange={(e) =>
                    onDeviceVolumeChange &&
                    onDeviceVolumeChange(device.id, parseFloat(e.target.value))
                  }
                  className="popup-range"
                />
              </div>
            </div>
          )}

          {!device.isDefault && (
            <button
              className="popup-default-btn"
              style={{ backgroundColor: accentColor }}
              disabled={device.state !== "Active"}
              onClick={() => {
                onSetDefault(device.id);
                setShowPopup(false);
              }}
            >
              ✓ Set as Default Device
            </button>
          )}
        </div>
      )}
    </div>
  );
};
