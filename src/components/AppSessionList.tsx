import React from "react";
import { AppSession, AudioDevice } from "../types/audio";
import { AppSessionRow } from "./AppSessionRow";

interface AppSessionListProps {
  sessions: AppSession[];
  devices: AudioDevice[];
  onRoute: (pid: number, deviceId: string) => void;
  onVolumeChange: (pid: number, volume: number) => void;
  onToggleMute: (pid: number, currentMuted: boolean) => void;
}

export const AppSessionList: React.FC<AppSessionListProps> = ({
  sessions,
  devices,
  onRoute,
  onVolumeChange,
  onToggleMute,
}) => {
  if (sessions.length === 0) {
    return <div className="empty-sessions">No active audio sessions detected.</div>;
  }

  return (
    <div className="app-session-list">
      {sessions.map((session) => (
        <AppSessionRow
          key={session.pid}
          session={session}
          devices={devices}
          onRoute={onRoute}
          onVolumeChange={onVolumeChange}
          onToggleMute={onToggleMute}
        />
      ))}
    </div>
  );
};
