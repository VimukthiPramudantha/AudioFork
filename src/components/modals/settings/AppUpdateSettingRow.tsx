import React, { useRef, useState } from "react";
import type { UpdaterProgress, UpdaterStatus } from "../../../hooks/useAppUpdate";

interface AppUpdateSettingRowProps {
  currentVersion: string | null;
  status: UpdaterStatus;
  progress: UpdaterProgress;
  error: string | null;
  updateAvailable: boolean;
  latestVersion: string | null;
  isUpdating: boolean;
  onCheckForUpdates: (manual?: boolean) => Promise<boolean>;
  onInstallUpdate: () => void;
}

export const AppUpdateSettingRow: React.FC<AppUpdateSettingRowProps> = ({
  currentVersion,
  status,
  progress,
  error,
  updateAvailable,
  latestVersion,
  isUpdating,
  onCheckForUpdates,
  onInstallUpdate,
}) => {
  const [noUpdateShake, setNoUpdateShake] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleUpdateClick = async (e: React.MouseEvent<HTMLLabelElement>) => {
    if (status === "checking" || isUpdating) {
      e.preventDefault();
      return;
    }

    if (!updateAvailable) {
      e.preventDefault();
      const found = await onCheckForUpdates(true);
      if (found) return;
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      setNoUpdateShake(false);
      requestAnimationFrame(() => setNoUpdateShake(true));
      timeoutRef.current = setTimeout(() => setNoUpdateShake(false), 5000);
      return;
    }
  };

  let subtitle = currentVersion
    ? `Current version v${currentVersion}`
    : "You are on the latest version";
  if (status === "checking") {
    subtitle = "Checking for updates...";
  } else if (status === "downloading") {
    subtitle =
      progress.total > 0
        ? `Downloading v${latestVersion}... (${progress.percent}%)`
        : `Downloading v${latestVersion}...`;
  } else if (status === "installing") {
    subtitle = `Installing v${latestVersion}...`;
  } else if (updateAvailable && latestVersion) {
    subtitle = `Version v${latestVersion} is available`;
  } else if (status === "up-to-date") {
    subtitle = currentVersion
      ? `You are on the latest version (v${currentVersion})`
      : "You are on the latest version";
  }

  const showUpToDate = noUpdateShake && status === "up-to-date";
  const showError = status === "error" && Boolean(error);

  return (
    <div className="settings-row" style={{ marginTop: 12 }}>
      <div>
        <div className="settings-row-title">App Update</div>
        <div className="settings-row-sub">{subtitle}</div>
        {showUpToDate && (
          <div
            style={{
              fontSize: 11,
              color: "rgb(34, 197, 94)",
              marginTop: 4,
              fontWeight: 600,
            }}
          >
            Already up to date
          </div>
        )}
        {showError && (
          <div
            style={{
              fontSize: 11,
              color: "rgb(239, 68, 68)",
              marginTop: 4,
              fontWeight: 600,
            }}
          >
            Update check failed: {error}
          </div>
        )}
      </div>

      <div className="update-dl-container">
        <label
          className={`update-dl-label${showUpToDate ? " update-dl-no-update" : ""}`}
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
