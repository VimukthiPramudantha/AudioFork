import React, { useState } from "react";
import { AppSession, AudioDevice } from "../../types/audio";
import { AppBubble } from "../apps/AppBubble";

interface UnassignedAppsTrayProps {
  sessions: AppSession[];
  devices: AudioDevice[];
  defaultDevice?: AudioDevice;
  isHoveredDropTarget?: boolean;
  onRoute: (pid: number, deviceId: string) => void;
  onVolumeChange: (pid: number, volume: number) => void;
  onToggleMute: (pid: number, currentMuted: boolean) => void;
  onStartAppDrag?: (session: AppSession, clientX: number, clientY: number) => void;
}

export const UnassignedAppsTray: React.FC<UnassignedAppsTrayProps> = ({
  sessions,
  devices,
  defaultDevice,
  isHoveredDropTarget = false,
  onRoute,
  onVolumeChange,
  onToggleMute,
  onStartAppDrag,
}) => {
  const [isDragOver, setIsDragOver] = useState(false);

  const handleDragEnter = (e: React.DragEvent) => {
    if (!defaultDevice) return;
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragOver = (e: React.DragEvent) => {
    if (!defaultDevice) return;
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
    if (!defaultDevice) return;
    const pidStr = e.dataTransfer.getData("text/plain");
    const pid = parseInt(pidStr, 10);
    if (!isNaN(pid)) {
      onRoute(pid, defaultDevice.id);
    }
  };

  return (
    <section
      className={`unassigned-apps-tray ${isDragOver || isHoveredDropTarget ? "tray-drag-over" : ""}`}
      data-drop-tray="true"
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      aria-label="Unassigned / Default Bus Applications"
    >
      <div className="tray-header">
        <div className="tray-title-group">
          <h2>Active Audio Streams (Unassigned / Default Bus)</h2>
          <span className="tray-count-pill">
            {sessions.length} {sessions.length === 1 ? "App" : "Apps"}
          </span>
        </div>
        <div className="tray-hint">
          <span>
            {defaultDevice
              ? `Plays through default: ${defaultDevice.name}`
              : "Plays through system default device"}
          </span>
        </div>
      </div>

      {sessions.length === 0 ? (
        <div className="tray-empty">
          All active apps are routed to specific device orbits, or no audio sessions are active.
        </div>
      ) : (
        <div className="tray-bubbles-row">
          {sessions.map((session) => (
            <AppBubble
              key={session.pid}
              session={session}
              devices={devices}
              accentColor="#0077b6"
              onRoute={onRoute}
              onVolumeChange={onVolumeChange}
              onToggleMute={onToggleMute}
              onStartDrag={onStartAppDrag}
            />
          ))}
        </div>
      )}
    </section>
  );
};
