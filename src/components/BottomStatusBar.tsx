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
    <footer className="bottom-status-bar" aria-label="Audio Engine Status">
      <div className="status-bar-left">
        <span className="status-dot-live" aria-hidden="true" />
        <span className="status-item">
          Audio Sync: <strong>{pollLatencyMs}ms</strong>
        </span>
        <span className="status-sep">•</span>
        <span className="status-item">
          Active Streams: <strong>{activeStreamsCount}</strong>
        </span>
        <span className="status-sep">•</span>
        <span className="status-item">
          Devices: <strong>{devicesCount}</strong>
        </span>
      </div>
      <div className="status-bar-right">
        <div className="status-reset-wrapper">
          {confirming && (
            <div className="status-confirm-popover" role="dialog" aria-label="Confirm reset">
              <span className="status-confirm-text">Reset all links to default?</span>
              <button
                type="button"
                className="status-confirm-yes"
                onClick={() => {
                  setConfirming(false);
                  onResetAllLinks();
                }}
              >
                Yes
              </button>
              <button
                type="button"
                className="status-confirm-cancel"
                onClick={() => setConfirming(false)}
              >
                Cancel
              </button>
            </div>
          )}
          <button
            type="button"
            className="status-reset-btn"
            onClick={() => setConfirming((prev) => !prev)}
            title="Route all apps back to the default playback device"
          >
            Reset All Matrix Links
          </button>
        </div>
        <span className="status-sep">•</span>
        <span className="status-hint">
          Drag &amp; drop any app bubble onto a device orbit to route
        </span>
      </div>
    </footer>
  );
};
