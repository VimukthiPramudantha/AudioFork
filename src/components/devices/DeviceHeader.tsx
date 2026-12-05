import React from "react";
import { AudioDevice } from "../../types/audio";
import logoImg from "../../assets/logos/Logo.jpg";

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
  const defaultCapture = devices.find((d) => d.isDefault && d.deviceType === "capture");

  const playbackCount = devices.filter((d) => d.deviceType === "render").length;
  const captureCount = devices.filter((d) => d.deviceType === "capture").length;

  return (
    <header className="device-header">
      <div className="header-brand">
        <img src={logoImg} alt="AudioFork" className="header-logo" />
        <div className="header-brand-text">
          <div className="header-title-row">
            <h1>AudioFork</h1>
            <span className="header-live-pill">
              <span className="header-live-dot" aria-hidden="true" />
              WASAPI Active
            </span>
          </div>
          <span className="header-sub">
            {playbackCount} Output • {captureCount} Input
          </span>
        </div>
      </div>

      <div className="header-defaults">
        <div className="default-pill" title={defaultPlayback?.name || "None detected"}>
          <span className="material-symbols-outlined default-pill-icon" aria-hidden="true">
            {defaultPlayback?.name.toLowerCase().includes("headphone") ||
            defaultPlayback?.name.toLowerCase().includes("headset")
              ? "headphones"
              : "speaker_2"}
          </span>
          <span className="default-pill-label">Output</span>
          <strong className="default-pill-value">
            {defaultPlayback?.name || "None detected"}
          </strong>
        </div>
        <div className="default-pill" title={defaultCapture?.name || "None detected"}>
          <span className="material-symbols-outlined default-pill-icon" aria-hidden="true">
            mic
          </span>
          <span className="default-pill-label">Mic</span>
          <strong className="default-pill-value">
            {defaultCapture?.name || "None detected"}
          </strong>
        </div>
      </div>

      <div className="header-actions">
        <label className="toggle-pill">
          <input
            type="checkbox"
            checked={showAllDevices}
            onChange={onToggleShowAll}
          />
          <span>Show Disconnected</span>
        </label>
        <button onClick={onRefresh} className="btn-refresh-compact" title="Refresh devices & sessions">
          <span aria-hidden="true">↻</span>
          <span>Refresh</span>
        </button>
      </div>
    </header>
  );
};
