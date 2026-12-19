import React, { useState } from "react";

interface AppUpdateSettingRowProps {
  updateAvailable: boolean;
  latestVersion: string | null;
  isUpdating: boolean;
  onInstallUpdate: () => void;
}

export const AppUpdateSettingRow: React.FC<AppUpdateSettingRowProps> = ({
  updateAvailable,
  latestVersion,
  isUpdating,
  onInstallUpdate,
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
  );
};
