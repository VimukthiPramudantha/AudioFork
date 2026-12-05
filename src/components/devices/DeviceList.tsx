import React from "react";
import { AudioDevice } from "../../types/audio";

interface DeviceListProps {
  devices: AudioDevice[];
  showAllDevices: boolean;
  filterType?: "all" | "sounds" | "mic";
  onSetDefault: (deviceId: string) => void;
  onDeviceVolumeChange?: (deviceId: string, volume: number) => void;
  onDeviceToggleMute?: (deviceId: string, currentMuted: boolean) => void;
}

export const DeviceList: React.FC<DeviceListProps> = ({
  devices,
  showAllDevices,
  filterType = "all",
  onSetDefault,
  onDeviceVolumeChange,
  onDeviceToggleMute,
}) => {
  const filteredDevices = showAllDevices
    ? devices
    : devices.filter((d) => d.state === "Active");

  const playbackDevices = filteredDevices.filter((d) => d.deviceType === "render");
  const captureDevices = filteredDevices.filter((d) => d.deviceType === "capture");

  const showPlayback = filterType === "all" || filterType === "sounds";
  const showCapture = filterType === "all" || filterType === "mic";

  const getDeviceIcon = (device: AudioDevice) => {
    if (device.deviceType === "capture") return "🎙️";
    const nameLower = device.name.toLowerCase();
    if (nameLower.includes("headphone") || nameLower.includes("headset")) return "🎧";
    if (nameLower.includes("speaker")) return "🔊";
    if (nameLower.includes("hdmi") || nameLower.includes("digital")) return "🖥️";
    return "🔈";
  };

  const renderCard = (d: AudioDevice) => (
    <div
      key={d.id}
      className={`device-card ${d.isDefault ? "default" : ""} ${
        d.state !== "Active" ? "inactive" : ""
      }`}
    >
      <div className="device-card-header">
        <span className="device-card-icon">{getDeviceIcon(d)}</span>
        <div className="device-card-meta">
          <span className="device-card-name" title={d.name}>
            {d.name}
          </span>
          <span className="device-status">
            {d.isDefault && <span className="badge-default">DEFAULT</span>}
            <span className={`badge-state state-${d.state.toLowerCase()}`}>
              {d.state}
            </span>
          </span>
        </div>
      </div>
      {d.state === "Active" && d.volume !== undefined && d.volume !== null && (
        <div className="device-volume-control">
          {onDeviceToggleMute && (
            <button
              className={`btn-device-mute ${d.isMuted ? "muted" : ""}`}
              onClick={() => onDeviceToggleMute(d.id, !!d.isMuted)}
              title={d.isMuted ? "Unmute Device" : "Mute Device"}
            >
              {d.isMuted ? "🔇" : "🔊"}
            </button>
          )}
          <input
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={d.volume}
            onChange={(e) =>
              onDeviceVolumeChange &&
              onDeviceVolumeChange(d.id, parseFloat(e.target.value))
            }
            className="device-volume-slider"
            title={`System Volume: ${Math.round(d.volume * 100)}%`}
          />
          <span className="device-volume-label">
            {Math.round(d.volume * 100)}%
          </span>
        </div>
      )}
      <div className="device-card-actions">
        {d.isDefault ? (
          <span className="current-default-indicator">Active Default</span>
        ) : (
          <button
            className="btn-set-default"
            disabled={d.state !== "Active"}
            onClick={() => onSetDefault(d.id)}
            title={
              d.state !== "Active"
                ? "Device must be Active to set as default"
                : `Set as default ${d.deviceType === "render" ? "Output" : "Input"}`
            }
          >
            Set as Default
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="devices-section">
      <h2>
        {filterType === "sounds" && `Playback & Sound Outputs (${playbackDevices.length})`}
        {filterType === "mic" && `Microphone & Input Devices (${captureDevices.length})`}
        {filterType === "all" && `Connected & Discovered Audio Devices (${filteredDevices.length})`}
      </h2>

      {showPlayback && (
        <div className="devices-category">
          <h3>Playback Devices (Speakers, Headphones, Monitors)</h3>
          {playbackDevices.length === 0 ? (
            <p className="empty-sub">No playback devices found.</p>
          ) : (
            <div className="device-grid">{playbackDevices.map(renderCard)}</div>
          )}
        </div>
      )}

      {showCapture && (
        <div className="devices-category">
          <h3>Recording Devices (Microphones, Line-in)</h3>
          {captureDevices.length === 0 ? (
            <p className="empty-sub">No recording devices found.</p>
          ) : (
            <div className="device-grid">{captureDevices.map(renderCard)}</div>
          )}
        </div>
      )}
    </div>
  );
};
