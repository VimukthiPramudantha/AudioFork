import React from "react";
import { AudioDevice } from "../types/audio";

interface DeviceListProps {
  devices: AudioDevice[];
  showAllDevices: boolean;
}

export const DeviceList: React.FC<DeviceListProps> = ({ devices, showAllDevices }) => {
  const filteredDevices = showAllDevices
    ? devices
    : devices.filter((d) => d.state === "Active");

  const playbackDevices = filteredDevices.filter((d) => d.deviceType === "render");
  const captureDevices = filteredDevices.filter((d) => d.deviceType === "capture");

  const getDeviceIcon = (device: AudioDevice) => {
    if (device.deviceType === "capture") return "🎙️";
    const nameLower = device.name.toLowerCase();
    if (nameLower.includes("headphone") || nameLower.includes("headset")) return "🎧";
    if (nameLower.includes("speaker")) return "🔊";
    if (nameLower.includes("hdmi") || nameLower.includes("digital")) return "🖥️";
    return "🔈";
  };

  return (
    <div className="devices-section">
      <h2>Connected & Discovered Audio Devices ({filteredDevices.length})</h2>

      <div className="devices-category">
        <h3>Playback Devices (Speakers, Headphones, Monitors)</h3>
        {playbackDevices.length === 0 ? (
          <p className="empty-sub">No playback devices found.</p>
        ) : (
          <div className="device-grid">
            {playbackDevices.map((d) => (
              <div
                key={d.id}
                className={`device-card ${d.isDefault ? "default" : ""} ${d.state !== "Active" ? "inactive" : ""}`}
              >
                <div className="device-card-header">
                  <span className="device-card-icon">{getDeviceIcon(d)}</span>
                  <div className="device-card-meta">
                    <span className="device-card-name">{d.name}</span>
                    <span className="device-status">
                      {d.isDefault && <span className="badge-default">DEFAULT</span>}
                      <span className={`badge-state state-${d.state.toLowerCase()}`}>
                        {d.state}
                      </span>
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="devices-category">
        <h3>Recording Devices (Microphones, Line-in)</h3>
        {captureDevices.length === 0 ? (
          <p className="empty-sub">No recording devices found.</p>
        ) : (
          <div className="device-grid">
            {captureDevices.map((d) => (
              <div
                key={d.id}
                className={`device-card ${d.state !== "Active" ? "inactive" : ""}`}
              >
                <div className="device-card-header">
                  <span className="device-card-icon">{getDeviceIcon(d)}</span>
                  <div className="device-card-meta">
                    <span className="device-card-name">{d.name}</span>
                    <span className="device-status">
                      <span className={`badge-state state-${d.state.toLowerCase()}`}>
                        {d.state}
                      </span>
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
