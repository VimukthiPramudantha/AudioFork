import { useState, useEffect, useCallback } from "react";
import "./App.css";
import { AudioDevice, AppSession } from "./types/audio";
import {
  getAudioDevices,
  getAppSessions,
  routeAppToDevice,
  setAppVolume,
  setAppMute,
} from "./services/audioApi";
import { DeviceHeader } from "./components/DeviceHeader";
import { AppSessionList } from "./components/AppSessionList";

function App() {
  const [devices, setDevices] = useState<AudioDevice[]>([]);
  const [sessions, setSessions] = useState<AppSession[]>([]);
  const [loading, setLoading] = useState(false);

  const refreshAudioData = useCallback(async () => {
    setLoading(true);
    try {
      const [fetchedDevices, fetchedSessions] = await Promise.all([
        getAudioDevices(),
        getAppSessions(),
      ]);
      setDevices(fetchedDevices);
      setSessions(fetchedSessions);
    } catch (err) {
      console.error("Error refreshing audio data:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAudioData();
  }, [refreshAudioData]);

  const handleRoute = async (pid: number, deviceId: string) => {
    try {
      await routeAppToDevice(pid, deviceId);
      await refreshAudioData();
    } catch (err) {
      console.error(`Failed to route PID ${pid} to device ${deviceId}:`, err);
    }
  };

  const handleVolumeChange = async (pid: number, volume: number) => {
    try {
      await setAppVolume(pid, volume);
      setSessions((prev) =>
        prev.map((s) => (s.pid === pid ? { ...s, volume } : s))
      );
    } catch (err) {
      console.error(`Failed to set volume for PID ${pid}:`, err);
    }
  };

  const handleToggleMute = async (pid: number, currentMuted: boolean) => {
    try {
      const newMute = !currentMuted;
      await setAppMute(pid, newMute);
      setSessions((prev) =>
        prev.map((s) => (s.pid === pid ? { ...s, isMuted: newMute } : s))
      );
    } catch (err) {
      console.error(`Failed to toggle mute for PID ${pid}:`, err);
    }
  };

  return (
    <div className="audio-router-app">
      <DeviceHeader devices={devices} onRefresh={refreshAudioData} />
      <main className="content">
        {loading && <div className="loading-bar">Refreshing audio state...</div>}
        <AppSessionList
          sessions={sessions}
          devices={devices}
          onRoute={handleRoute}
          onVolumeChange={handleVolumeChange}
          onToggleMute={handleToggleMute}
        />
      </main>
    </div>
  );
}

export default App;
