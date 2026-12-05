import React from "react";
import { AppSession, AudioDevice } from "../../types/audio";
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
    return (
      <div className="empty-sessions">
        <p>No audio-producing applications detected right now.</p>
        <span className="empty-sub">
          Start playing audio in Spotify, Chrome, YouTube, Discord, or a game and click Refresh.
        </span>
      </div>
    );
  }

  const activeSessions = sessions.filter((s) => s.state === "Active");
  const idleSessions = sessions.filter((s) => s.state !== "Active");

  return (
    <div className="app-session-list">
      {activeSessions.length > 0 && (
        <div className="session-group">
          <h3 className="session-group-title">Currently Playing Audio ({activeSessions.length})</h3>
          {activeSessions.map((session) => (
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
      )}

      {idleSessions.length > 0 && (
        <div className="session-group">
          <h3 className="session-group-title">Idle Audio Applications ({idleSessions.length})</h3>
          {idleSessions.map((session) => (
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
      )}
    </div>
  );
};
