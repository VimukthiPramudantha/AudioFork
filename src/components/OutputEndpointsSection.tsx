import React, { useState } from "react";
import { AudioDevice, AppSession } from "../types/audio";

interface OutputEndpointsSectionProps {
  devices: AudioDevice[];                // only render = render devices
  sessions: AppSession[];
  onSetDefault: (deviceId: string) => void;
  onDeviceVolumeChange: (deviceId: string, volume: number) => void;
  onDeviceToggleMute: (deviceId: string, currentMuted: boolean) => void;
  onRouteApp: (pid: number, deviceId: string) => void;
  onRefresh: () => void;
  hoveredDeviceId: string | null;
}

function sliderBg(value: number): string {
  const pct = Math.round(value * 100);
  return `linear-gradient(to right, #0058bc ${pct}%, #e3e2e7 ${pct}%)`;
}

function getDeviceIcon(device: AudioDevice): string {
  const n = device.name.toLowerCase();
  if (n.includes("headphone") || n.includes("headset") || n.includes("airpod")) return "headphones";
  if (n.includes("speaker") || n.includes("display")) return "speaker_2";
  if (n.includes("hdmi") || n.includes("display") || n.includes("monitor")) return "desktop_mac";
  return "speaker_2";
}

/** Per-device chip list with drag-drop */
const EndpointCard: React.FC<{
  device: AudioDevice;
  assignedSessions: AppSession[];
  onSetDefault: (id: string) => void;
  onVolumeChange: (id: string, v: number) => void;
  onToggleMute: (id: string, m: boolean) => void;
  onRouteApp: (pid: number, deviceId: string) => void;
  isHovered: boolean;
}> = ({
  device, assignedSessions,
  onSetDefault, onVolumeChange, onToggleMute, onRouteApp, isHovered,
}) => {
  const [isDragOver, setIsDragOver] = useState(false);
  const vol = device.volume ?? 1;
  const pct = Math.round(vol * 100);
  const isActive = device.state === "Active";
  const isRender = device.deviceType === "render";

  const handleDragOver = (e: React.DragEvent) => {
    if (!isActive || !isRender) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    setIsDragOver(true);
  };
  const handleDragLeave = () => setIsDragOver(false);
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (!isActive || !isRender) return;
    const pid = parseInt(e.dataTransfer.getData("text/plain"), 10);
    if (!isNaN(pid)) onRouteApp(pid, device.id);
  };

  return (
    <div
      className="endpoint-card"
      data-drop-device-id={isActive && isRender ? device.id : undefined}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      style={
        (isDragOver || isHovered) && isActive
          ? { outline: "2px dashed #0058bc", outlineOffset: 2 }
          : undefined
      }
    >
      {/* Card header */}
      <div className="endpoint-card-header">
        <div
          className={`endpoint-icon-wrap${device.deviceType === "capture" ? "" : " primary"}`}
          style={{ color: isActive ? undefined : "var(--text-muted)" }}
        >
          <span className="material-symbols-outlined">{getDeviceIcon(device)}</span>
        </div>

        <div className="endpoint-info">
          <div className="endpoint-name-row">
            <span className="endpoint-name">{device.name}</span>
            {isActive && <span className="online-dot" />}
            {device.isDefault && <span className="default-pill">DEFAULT</span>}
          </div>
          <div className="endpoint-sub-row">
            <span className="endpoint-sub">{device.state} · {device.deviceType === "render" ? "Output" : "Input"}</span>
            {device.batteryLevel !== undefined && device.batteryLevel !== null && (
              <span
                className="endpoint-sub"
                style={{ display: "inline-flex", alignItems: "center", gap: 3, color: device.batteryLevel <= 20 ? "var(--red)" : "var(--green)", fontWeight: 600 }}
                title={`Battery: ${Math.round(device.batteryLevel)}%`}
              >
                <span className="material-symbols-outlined" style={{ fontSize: 13 }}>
                  {device.batteryLevel <= 20 ? "battery_1_bar" : device.batteryLevel <= 50 ? "battery_3_bar" : "battery_5_bar"}
                </span>
                {Math.round(device.batteryLevel)}%
              </span>
            )}
          </div>
        </div>

        <div className="endpoint-actions">
          {!device.isDefault && isActive && (
            <button
              className="btn-set-default"
              onClick={() => onSetDefault(device.id)}
              title="Set as default device"
            >
              Set Default
            </button>
          )}
          {device.volume !== undefined && (
            <button
              className={`mute-btn${device.isMuted ? " is-muted" : ""}`}
              onClick={() => onToggleMute(device.id, !!device.isMuted)}
              title={device.isMuted ? "Unmute" : "Mute"}
            >
              <span className="material-symbols-outlined">
                {device.isMuted ? "volume_off" : "volume_up"}
              </span>
            </button>
          )}
          <button className="icon-btn" title="Device settings">
            <span className="material-symbols-outlined">more_horiz</span>
          </button>
        </div>
      </div>

      {/* Master volume */}
      {device.volume !== undefined && isActive && (
        <div className="endpoint-vol-row">
          <span className="endpoint-vol-label">Master</span>
          <input
            type="range"
            min={0} max={1} step={0.01}
            value={vol}
            style={{ flex: 1, background: sliderBg(vol) }}
            onChange={(e) => onVolumeChange(device.id, parseFloat(e.target.value))}
          />
          <span className="vol-pct">{device.isMuted ? "Muted" : `${pct}%`}</span>
        </div>
      )}

      {/* Routed apps drop zone */}
      {isRender && (
        <div className="routed-zone">
          <div className="routed-zone-header">
            <span className="routed-zone-title">Routed Apps</span>
            <span className="routed-zone-hint">Drop to assign</span>
          </div>
          <div
            className={`drop-zone${isDragOver || isHovered ? " drag-over" : ""}`}
            data-drop-device-id={device.id}
          >
            {assignedSessions.length === 0 && (
              <span style={{ fontSize: 10, color: "var(--text-muted)", alignSelf: "center", padding: "0 4px" }}>
                No apps routed here
              </span>
            )}
            {assignedSessions.map((s) => (
              <span key={s.pid} className="app-chip">
                <span
                  className="chip-icon"
                  style={{ background: "#0058bc" }}
                >
                  <span className="material-symbols-outlined">music_note</span>
                </span>
                {s.appName}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export const OutputEndpointsSection: React.FC<OutputEndpointsSectionProps> = ({
  devices,
  sessions,
  onSetDefault,
  onDeviceVolumeChange,
  onDeviceToggleMute,
  onRouteApp,
  onRefresh,
  hoveredDeviceId,
}) => {
  const [isExpanded, setIsExpanded] = useState(true);
  const renderDevices = devices.filter((d) => d.deviceType === "render");
  const isStacked = renderDevices.length > 1 && !isExpanded;

  return (
    <section className="section-card">
      {/* Header */}
      <div className="section-header">
        <div className="section-header-left">
          <div className="section-icon green">
            <span className="material-symbols-outlined">speaker</span>
          </div>
          <div>
            <div className="section-title">Audio Output Endpoints</div>
            <div className="section-subtitle">Drop apps here to redirect playback</div>
          </div>
        </div>
        <div className="section-header-right">
          <span className="badge badge-green">{renderDevices.length} Devices</span>
          {renderDevices.length > 1 && (
            <button
              className="btn-set-default"
              onClick={() => setIsExpanded((p) => !p)}
              title={isExpanded ? "Stack devices" : "Expand all devices"}
            >
              {isExpanded ? "Stack" : `Expand (${renderDevices.length})`}
            </button>
          )}
          <button className="icon-btn" onClick={onRefresh} title="Refresh hardware">
            <span className="material-symbols-outlined">sync</span>
          </button>
        </div>
      </div>

      <div
        className={`endpoint-list${isStacked ? " is-stacked" : ""}`}
        onClick={() => {
          if (isStacked) setIsExpanded(true);
        }}
      >
        {renderDevices.length === 0 ? (
          <div style={{ padding: 24, textAlign: "center", color: "var(--text-muted)", fontSize: 12 }}>
            No output devices found
          </div>
        ) : (
          renderDevices.map((device, idx) => {
            if (isStacked && idx > 2) return null;
            const assigned = sessions.filter((s) => s.currentDeviceId === device.id);
            const stackStyle: React.CSSProperties | undefined = isStacked
              ? {
                  position: idx === 0 ? "relative" : "absolute",
                  top: idx === 0 ? 0 : idx * 10,
                  left: 0,
                  right: 0,
                  zIndex: renderDevices.length - idx,
                  transform: idx === 0 ? "none" : `scale(${1 - idx * 0.03})`,
                  transformOrigin: "top center",
                  opacity: idx === 0 ? 1 : 1 - idx * 0.15,
                  pointerEvents: idx === 0 ? "auto" : "none",
                }
              : undefined;

            return (
              <div key={device.id} style={stackStyle}>
                <EndpointCard
                  device={device}
                  assignedSessions={assigned}
                  onSetDefault={onSetDefault}
                  onVolumeChange={onDeviceVolumeChange}
                  onToggleMute={onDeviceToggleMute}
                  onRouteApp={onRouteApp}
                  isHovered={hoveredDeviceId === device.id}
                />
              </div>
            );
          })
        )}
        {isStacked && (
          <div className="stack-count-pill">
            +{renderDevices.length - 1} more {renderDevices.length - 1 === 1 ? "device" : "devices"} behind · Click to expand
          </div>
        )}
      </div>
    </section>
  );
};
