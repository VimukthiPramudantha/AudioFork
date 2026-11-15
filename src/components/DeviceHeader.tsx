import React from "react";
import { AudioDevice } from "../types/audio";

interface DeviceHeaderProps {
  devices: AudioDevice[];
  onRefresh: () => void;
  showAllDevices: boolean;
  onToggleShowAll: () => void;
}

export const DeviceHeader: React.FC<DeviceHeaderProps> = ({
  devices,
  onRefresh,
  showAllDevices,
  onToggleShowAll,
}) => {
  const defaultPlayback = devices.find((d) => d.isDefault && d.deviceType === "render");
  const playbackCount = devices.filter((d) => d.deviceType === "render").length;
  const captureCount = devices.filter((d) => d.deviceType === "capture").length;

  return (
    <header className="device-header">
      <div className="header-info">
        <h1>Audio Router</h1>
        <p className="default-device">
          Default Playback: <strong>{defaultPlayback?.name || "None detected"}</strong>
        </p>
        <span className="device-counts">
          {playbackCount} Playback (Speakers/Headphones) • {captureCount} Recording (Microphones)
        </span>
      </div>
      <div className="header-actions">
        <label className="toggle-label">
          <input
            type="checkbox"
            checked={showAllDevices}
            onChange={onToggleShowAll}
          />
          Show Disconnected / Unplugged
        </label>
        <button onClick={onRefresh} className="btn-refresh">
          Refresh
        </button>
      </div>
    </header>
  );
};
