import React, { useEffect, useState, useCallback } from "react";
import { AudioDevice, AppSession } from "../../types/audio";
import { handleVolumeWheel } from "../../utils/volumeWheel";
import {
  getMicSessions,
  setMicAppVolume,
  setMicAppMute,
} from "../../services/audioApi";

interface AudioInputSectionProps {
  captureDevices: AudioDevice[];
  sessions: AppSession[];                      // all sessions (for mic-using apps)
  onSetDefaultInput: (deviceId: string) => void;
  onDeviceVolumeChange: (deviceId: string, volume: number) => void;
  onDeviceToggleMute: (deviceId: string, currentMuted: boolean) => void;
  onAppVolumeChange: (pid: number, volume: number) => void;
  onAppToggleMute: (pid: number, currentMuted: boolean) => void;
}

function sliderBg(value: number, color = "#0058bc"): string {
  const pct = Math.round(value * 100);
  return `linear-gradient(to right, ${color} ${pct}%, #e3e2e7 ${pct}%)`;
}

function dbfsLabel(vol: number | undefined, muted?: boolean): string {
  if (muted) return "-∞ dBFS (Muted)";
  if (vol === undefined) return "—";
  if (vol === 0) return "-∞ dBFS";
  const db = 20 * Math.log10(vol);
  return `${db.toFixed(1)} dBFS`;
}

export const AudioInputSection: React.FC<AudioInputSectionProps> = ({
  captureDevices,
  sessions: _sessions,
  onSetDefaultInput,
  onDeviceVolumeChange,
  onDeviceToggleMute,
  onAppVolumeChange: _onAppVolumeChange,
  onAppToggleMute: _onAppToggleMute,
}) => {
  const defaultInput = captureDevices.find((d) => d.isDefault);
  const otherInputs  = captureDevices.filter((d) => !d.isDefault);

  // Real WASAPI eCapture (microphone) sessions, independent of playback sessions
  const [micSessions, setMicSessions] = useState<AppSession[]>([]);

  useEffect(() => {
    let cancelled = false;
    const poll = async () => {
      try {
        const list = await getMicSessions();
        if (!cancelled) setMicSessions(list);
      } catch {
        // Ignore transient COM/poll errors
      }
    };
    poll();
    const id = setInterval(poll, 1500);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  const handleMicAppVolume = useCallback((pid: number, volume: number) => {
    const clamped = Math.max(0, Math.min(1, volume));
    setMicSessions((prev) =>
      prev.map((s) => (s.pid === pid ? { ...s, volume: clamped } : s))
    );
    setMicAppVolume(pid, clamped).catch(() => {});
  }, []);

  const handleMicAppMute = useCallback((pid: number, currentMuted: boolean) => {
    const nextMuted = !currentMuted;
    setMicSessions((prev) =>
      prev.map((s) => (s.pid === pid ? { ...s, isMuted: nextMuted } : s))
    );
    setMicAppMute(pid, nextMuted).catch(() => {});
  }, []);

  const activeMicApps = micSessions.filter((s) => s.pid !== 0 && s.state === "Active");

  const defVol = defaultInput?.volume ?? 0.75;
  const defPct = Math.round(defVol * 100);

  const [livePeak, setLivePeak] = useState<number | null>(null);

  useEffect(() => {
    if (!defaultInput || defaultInput.isMuted) {
      setLivePeak(null);
      return;
    }

    let cancelled = false;
    let rafId = 0;
    let stream: MediaStream | null = null;
    let ctx: AudioContext | null = null;

    const startMeter = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) return;
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        ctx = new AudioContext();
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);

        const data = new Float32Array(analyser.fftSize);
        const tick = () => {
          if (cancelled) return;
          analyser.getFloatTimeDomainData(data);
          let peak = 0;
          for (let i = 0; i < data.length; i++) {
            const abs = Math.abs(data[i]);
            if (abs > peak) peak = abs;
          }
          setLivePeak(Math.min(1, peak));
          rafId = requestAnimationFrame(tick);
        };
        rafId = requestAnimationFrame(tick);
      } catch {
        // Permission denied or unavailable; fall back to device volume
      }
    };

    startMeter();

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      if (stream) stream.getTracks().forEach((t) => t.stop());
      if (ctx) ctx.close().catch(() => {});
    };
  }, [defaultInput?.id, defaultInput?.isMuted]);

  const meterLevel = defaultInput?.isMuted ? 0 : (livePeak !== null ? livePeak : defVol);
  const meterPct = Math.round(meterLevel * 100);

  return (
    <section className="section-card">

      {/* ── Section header ── */}
      <div className="section-header">
        <div className="section-header-left">
          <div className="section-icon primary">
            <span className="material-symbols-outlined">mic</span>
          </div>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <div className="section-title">Audio Input &amp; Microphone Routing</div>
              {defaultInput && (
                <span className="badge badge-green" style={{ display: "flex", alignItems: "center", gap: 4 }}>
                </span>
              )}
            </div>
            <div className="section-subtitle">
              {defaultInput ? defaultInput.name : "No default input detected"}
            </div>
          </div>
        </div>

        {/* Mute input */}
        <div className="section-header-right">
          {defaultInput && (
            <button
              className={`mute-btn${defaultInput.isMuted ? " is-muted" : ""}`}
              onClick={() => onDeviceToggleMute(defaultInput.id, !!defaultInput.isMuted)}
              title={defaultInput.isMuted ? "Unmute input" : "Mute input"}
              style={{ width: "auto", padding: "4px 10px", gap: 4, fontSize: 11, fontWeight: 500 }}
            >
              <span className="material-symbols-outlined">
                {defaultInput.isMuted ? "mic_off" : "mic"}
              </span>
              {defaultInput.isMuted ? "Unmute" : "Mute Input"}
            </button>
          )}
        </div>
      </div>

      {/* ── 3A: Default Input — Live Signal Peak ── */}
      {defaultInput ? (
        <div className="default-input-panel">
          <div className="default-input-top">
            <span className="live-dot" />
            <span className="default-input-label">
              Default Input — {defaultInput.name}
            </span>
            <span className="default-input-peak">
              {dbfsLabel(meterLevel, defaultInput.isMuted)}
            </span>
          </div>

          <div className="input-gain-vol-grid">
            {/* Hardware Gain */}
            <div className="gain-row">
              <span className="material-symbols-outlined">tune</span>
              <div style={{ flex: 1 }}>
                <div className="gain-labels">
                  <span>Hardware Preamp Gain</span>
                  <span>+{Math.round(defPct * 0.4)}dB</span>
                </div>
                <input
                  type="range"
                  min={0} max={1} step={0.01}
                  value={defVol}
                  className="green-thumb"
                  style={{ width: "100%", background: sliderBg(defVol, "#006b27") }}
                  onChange={(e) =>
                    onDeviceVolumeChange(defaultInput.id, parseFloat(e.target.value))
                  }
                  onWheel={(e) =>
                    handleVolumeWheel(e, defVol, (next) =>
                      onDeviceVolumeChange(defaultInput.id, next)
                    )
                  }
                />
              </div>
            </div>

            {/* Live Peak VU meter */}
            <div className="vu-panel">
              <div className="vu-header">
                <span className="vu-label">
                  Live Input Signal Peak
                  <span className="live-dot" />
                </span>
                <span className="vu-peak-val">{dbfsLabel(meterLevel, defaultInput.isMuted)}</span>
              </div>

              <div className="vu-bar-wrap">
                {/* green zone */}
                <div className="vu-green" style={{ width: `${Math.min(meterPct * 0.9, 65)}%` }} />
                {/* amber peak */}
                {meterPct > 70 && (
                  <div className="vu-amber" style={{ width: `${Math.min((meterPct - 70) * 0.5, 15)}%` }} />
                )}
                <div className="vu-empty" />
              </div>

              <div className="vu-scale">
                <span>-∞</span>
                <span>-36dB</span>
                <span>-24dB</span>
                <span>-12dB</span>
                <span>-6dB</span>
                <span className="clip">0dB (Clip)</span>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div style={{ padding: "16px 20px", color: "var(--text-muted)", fontSize: 12 }}>
          No default capture device detected.
        </div>
      )}

      {/* ── 3B: Other Input Devices ── */}
      <div className="other-inputs-header">
        <span className="other-inputs-title">Other Input Devices</span>
        <button className="btn-refresh">
          <span className="material-symbols-outlined">sync</span>
          Refresh
        </button>
      </div>

      <div className="input-devices-grid">
        {otherInputs.length === 0 && (
          <div style={{ gridColumn: "1/-1", fontSize: 11, color: "var(--text-muted)", padding: "8px 0" }}>
            No other input devices found.
          </div>
        )}
        {otherInputs.map((device) => {
          const vol = device.volume ?? 0;
          const isActive = device.state === "Active";
          return (
            <div
              key={device.id}
              className={`input-device-card${!isActive ? " opacity-60" : ""}`}
            >
              <div className="input-device-top">
                <div className="input-device-icon">
                  <span className="material-symbols-outlined">mic</span>
                </div>
                <div className="input-device-info">
                  <div className="input-device-name">{device.name}</div>
                  <div className="input-device-sub">{device.state}</div>
                </div>
              </div>

              {/* Signal bar */}
              <div className="input-device-vu">
                <div className="bar-green" style={{ width: `${Math.min(vol * 100 * 0.8, 65)}%` }} />
                {vol > 0.75 && <div className="bar-amber" style={{ width: "8%" }} />}
              </div>

              <div className="input-device-footer">
                <span className="input-device-dbfs">{dbfsLabel(vol, device.isMuted)}</span>
                <button
                  className="btn-set-default-input"
                  onClick={() => onSetDefaultInput(device.id)}
                  disabled={!isActive}
                >
                  Set Default
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* ── 3C: Mic App Routing ── */}
      <div className="mic-routing-header">
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span className="mic-routing-title">Microphone App Routing &amp; Live Levels</span>
            <span className="badge badge-muted">{activeMicApps.length} Apps with Access</span>
          </div>
          <div className="mic-routing-hint">Volume controls per-app mic stream</div>
        </div>
      </div>

      <div className="mic-apps-grid">
        {activeMicApps.length === 0 && (
          <div style={{ gridColumn: "1/-1", fontSize: 11, color: "var(--text-muted)", padding: "8px 0" }}>
            No applications are currently using the microphone.
          </div>
        )}
        {activeMicApps.map((session) => {
          const vol = session.volume ?? 0;
          const pct = Math.round(vol * 100);
          return (
            <div key={session.pid} className="mic-app-card armed">
              <div className="mic-app-top">
                <div className="mic-app-left">
                  <div
                    className="mic-app-icon"
                    style={{ background: "var(--primary-bg)", color: "var(--primary)" }}
                  >
                    <span className="material-symbols-outlined">mic</span>
                  </div>
                  <div>
                    <div className="mic-app-name">{session.appName}</div>
                    <div className="mic-app-status" style={{ color: "var(--primary)" }}>
                      <span className="live-dot" style={{ background: "var(--primary)" }} />
                      Capturing (PID {session.pid})
                    </div>
                  </div>
                </div>
                <span className="mic-app-badge blue-badge">LIVE</span>
              </div>

              {/* Meter */}
              <div className="mic-app-meter">
                <div className="mic-meter-labels">
                  <span>Mic In (App)</span>
                  <span className="dbfs">{dbfsLabel(vol, session.isMuted)}</span>
                </div>
                <div className="input-device-vu">
                  <div className="bar-green" style={{ width: `${Math.min(pct * 0.8, 65)}%` }} />
                  {pct > 70 && <div className="bar-amber" style={{ width: "8%" }} />}
                </div>
              </div>

              {/* Volume */}
              <div className="vol-row">
                <button
                  className={`mute-btn${session.isMuted ? " is-muted" : ""}`}
                  onClick={() => handleMicAppMute(session.pid, session.isMuted)}
                >
                  <span className="material-symbols-outlined">
                    {session.isMuted ? "mic_off" : "mic"}
                  </span>
                </button>
                <input
                  type="range"
                  min={0} max={1} step={0.01}
                  value={vol}
                  className="green-thumb"
                  style={{ flex: 1, background: sliderBg(vol, "#006b27") }}
                  onChange={(e) => handleMicAppVolume(session.pid, parseFloat(e.target.value))}
                  onWheel={(e) =>
                    handleVolumeWheel(e, vol, (next) => handleMicAppVolume(session.pid, next))
                  }
                />
                <span className="vol-pct">{session.isMuted ? "Muted" : `${pct}%`}</span>
              </div>

              <div className="mic-app-footer">
                <span className="mic-app-footer-label">Per-App Mic Input (eCapture)</span>
                <button
                  className="mic-app-footer-btn"
                  onClick={() => handleMicAppMute(session.pid, session.isMuted)}
                >
                  {session.isMuted ? "Unmute App" : "Mute App"}
                </button>
              </div>
            </div>
          );
        })}
      </div>

    </section>
  );
};
