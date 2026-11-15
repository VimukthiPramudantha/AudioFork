import React from "react";
import { AudioDevice } from "../types/audio";

interface DeviceHeaderProps {
  devices: AudioDevice[];
  onRefresh: () => void;
}

export const DeviceHeader: React.FC<DeviceHeaderProps> = ({ devices, onRefresh }) => {
  const defaultDevice = devices.find((d) => d.isDefault);

  return (
    <header className="device-header">
      <div className="header-info">
        <h1>Audio Router</h1>
        <p className="default-device">
          Default Playback: <strong>{defaultDevice?.name || "None detected"}</strong>
        </p>
      </div>
      <div className="header-actions">
        <button onClick={onRefresh} className="btn-refresh">
          Refresh
        </button>
      </div>
    </header>
  );
};
