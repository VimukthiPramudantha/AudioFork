import React, { useState } from "react";

interface BottomStatusBarProps {
  pollLatencyMs: number;
  activeStreamsCount: number;
  devicesCount: number;
  onResetAllLinks: () => void;
}

export const BottomStatusBar: React.FC<BottomStatusBarProps> = ({
  pollLatencyMs,
  activeStreamsCount,
  devicesCount,
  onResetAllLinks,
}) => {
  const [confirming, setConfirming] = useState(false);

  return (
    <div className="status-bar" style={{ position: "relative" }}>
      <div className="status-left">
        <span className="live-dot" />
        <span className="status-item">
          Audio Sync: <strong>{pollLatencyMs}ms</strong>
        </span>
        <span className="status-sep" />
        <span className="status-item">
          Active Streams: <strong>{activeStreamsCount}</strong>
        </span>
        <span className="status-sep" />
        <span className="status-item">
          Devices: <strong>{devicesCount}</strong>
        </span>
        <span className="status-sep" />
        <span className="status-item">Virtual Bus Engine: <strong>Running</strong></span>
      </div>

      <div className="status-right">
        <button className="status-action-btn">
          <span className="material-symbols-outlined">file_download</span>
          Export Profile
        </button>

        <span className="status-sep" />

        <div style={{ position: "relative" }}>
          {confirming && (
            <div className="confirm-popover">
              <span>Reset all app links to default?</span>
              <button
                className="confirm-btn yes"
                onClick={() => { setConfirming(false); onResetAllLinks(); }}
              >
                Yes, Reset
              </button>
              <button
                className="confirm-btn cancel"
                onClick={() => setConfirming(false)}
              >
                Cancel
              </button>
            </div>
          )}
          <button
            className="status-action-btn"
            onClick={() => setConfirming((p) => !p)}
            title="Route all apps back to the default playback device"
          >
            <span className="material-symbols-outlined">restart_alt</span>
            Reset All Matrix Links
          </button>
        </div>
      </div>
    </div>
  );
};
