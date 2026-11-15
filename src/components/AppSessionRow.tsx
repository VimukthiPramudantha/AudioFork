import React from "react";
import { AppSession, AudioDevice } from "../types/audio";

interface AppSessionRowProps {
  session: AppSession;
  devices: AudioDevice[];
  onRoute: (pid: number, deviceId: string) => void;
  onVolumeChange: (pid: number, volume: number) => void;
  onToggleMute: (pid: number, currentMuted: boolean) => void;
}

export const AppSessionRow: React.FC<AppSessionRowProps> = ({
  session,
  devices,
  onRoute,
  onVolumeChange,
  onToggleMute,
}) => {
  return (
    <div className="app-session-row">
      <div className="app-info">
        <span className="app-icon">{session.icon || "🎵"}</span>
        <div className="app-details">
          <span className="app-name">{session.appName || session.processName}</span>
          <span className="app-pid">PID: {session.pid}</span>
        </div>
      </div>

      <div className="app-controls">
        <button
          className={`btn-mute ${session.isMuted ? "muted" : ""}`}
          onClick={() => onToggleMute(session.pid, session.isMuted)}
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
          className="volume-slider"
        />
        <span className="volume-label">{Math.round(session.volume * 100)}%</span>

        <select
          value={session.currentDeviceId || ""}
          onChange={(e) => onRoute(session.pid, e.target.value)}
          className="device-select"
        >
          <option value="" disabled>
            Select Device
          </option>
          {devices.map((device) => (
            <option key={device.id} value={device.id}>
              {device.name} {device.isDefault ? "(Default)" : ""}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
};
