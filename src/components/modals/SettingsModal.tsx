import React, { useState } from "react";

interface SettingsModalProps {
  darkMode: boolean;
  onToggleDarkMode: (dark: boolean) => void;
  updateAvailable: boolean;
  latestVersion: string | null;
  isUpdating: boolean;
  onInstallUpdate: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  darkMode,
  onToggleDarkMode,
  updateAvailable,
  latestVersion,
  isUpdating,
  onInstallUpdate,
  onClose,
}) => {
  const [noUpdateShake, setNoUpdateShake] = useState(false);

  const handleUpdateClick = (e: React.MouseEvent<HTMLLabelElement>) => {
    if (!updateAvailable) {
      e.preventDefault();
      setNoUpdateShake(false);
      requestAnimationFrame(() => setNoUpdateShake(true));
      setTimeout(() => setNoUpdateShake(false), 600);
      return;
    }
    if (isUpdating) {
      e.preventDefault();
    }
  };
  return (
    <div className="settings-backdrop" onClick={onClose}>
      <div className="settings-modal" onClick={(e) => e.stopPropagation()}>
        <div className="settings-modal-header">
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span
              className="material-symbols-outlined"
              style={{ color: "var(--primary)", fontSize: 20 }}
            >
              settings
            </span>
            <span className="settings-modal-title">Settings</span>
          </div>
          <button className="icon-btn" onClick={onClose} title="Close">
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        <div className="settings-row">
          <div>
            <div className="settings-row-title">Dark Mode</div>
            <div className="settings-row-sub">
              Switch between light and dark appearance
            </div>
          </div>

          <div className="toggle-container">
            <input
              type="checkbox"
              className="toggle-input"
              checked={darkMode}
              onChange={(e) => onToggleDarkMode(e.target.checked)}
              aria-label="Toggle Dark Mode"
            />
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 292 142" className="toggle">
              <path
                d="M71 142C31.7878 142 0 110.212 0 71C0 31.7878 31.7878 0 71 0C110.212 0 119 30 146 30C173 30 182 0 221 0C260 0 292 31.7878 292 71C292 110.212 260.212 142 221 142C181.788 142 173 112 146 112C119 112 110.212 142 71 142Z"
                className="toggle-background"
              />
              <rect rx="6" height="64" width="12" y="39" x="64" className="toggle-icon on" />
              <path
                d="M221 91C232.046 91 241 82.0457 241 71C241 59.9543 232.046 51 221 51C209.954 51 201 59.9543 201 71C201 82.0457 209.954 91 221 91ZM221 103C238.673 103 253 88.6731 253 71C253 53.3269 238.673 39 221 39C203.327 39 189 53.3269 189 71C189 88.6731 203.327 103 221 103Z"
                fillRule="evenodd"
                className="toggle-icon off"
              />
              <g filter="url('#goo')">
                <rect fill="#fff" rx="29" height="58" width="116" y="42" x="13" className="toggle-circle-center" />
                <rect fill="#fff" rx="58" height="114" width="114" y="14" x="14" className="toggle-circle left" />
                <rect fill="#fff" rx="58" height="114" width="114" y="14" x="164" className="toggle-circle right" />
              </g>
              <filter id="goo">
                <feGaussianBlur stdDeviation="10" result="blur" in="SourceGraphic" />
                <feColorMatrix
                  result="goo"
                  values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -7"
                  mode="matrix"
                  in="blur"
                />
              </filter>
            </svg>
          </div>
        </div>

        <div className="settings-row" style={{ marginTop: 12 }}>
          <div>
            <div className="settings-row-title">App Update</div>
            <div className="settings-row-sub">
              {updateAvailable
                ? `Version v${latestVersion} is available`
                : "You are on the latest version"}
            </div>
            {noUpdateShake && (
              <div
                style={{
                  fontSize: 11,
                  color: "rgb(239, 68, 68)",
                  marginTop: 4,
                  fontWeight: 600,
                }}
              >
                Already up to date
              </div>
            )}
          </div>

          <div className="update-dl-container">
            <label
              className={`update-dl-label${noUpdateShake ? " update-dl-no-update" : ""}`}
              onClick={handleUpdateClick}
            >
              <input
                type="checkbox"
                className="update-dl-input"
                checked={Boolean(updateAvailable && isUpdating)}
                onChange={() => {
                  if (updateAvailable && !isUpdating) {
                    onInstallUpdate();
                  }
                }}
              />
              <span className="update-dl-circle">
                <svg
                  className="update-dl-icon"
                  aria-hidden="true"
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                >
                  <path
                    stroke="currentColor"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="1.5"
                    d="M12 19V5m0 14-4-4m4 4 4-4"
                  />
                </svg>
                <div className="update-dl-square" />
              </span>
              <p className="update-dl-title">Download</p>
              <p className="update-dl-title">Open</p>
            </label>
          </div>
        </div>
      </div>
    </div>
  );
};
