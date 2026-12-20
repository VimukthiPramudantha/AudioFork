import React, { useState } from "react";
import { DarkModeSettingRow } from "./settings/DarkModeSettingRow";
import { AppUpdateSettingRow } from "./settings/AppUpdateSettingRow";
import { HotkeysSettingSection } from "./settings/HotkeysSettingSection";
import { HotkeysModal } from "./HotkeysModal";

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
  const [showHotkeys, setShowHotkeys] = useState(false);

  if (showHotkeys) {
    return <HotkeysModal onClose={() => setShowHotkeys(false)} />;
  }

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

        <DarkModeSettingRow
          darkMode={darkMode}
          onToggleDarkMode={onToggleDarkMode}
        />

        <AppUpdateSettingRow
          updateAvailable={updateAvailable}
          latestVersion={latestVersion}
          isUpdating={isUpdating}
          onInstallUpdate={onInstallUpdate}
        />

        <HotkeysSettingSection onOpen={() => setShowHotkeys(true)} />
      </div>
    </div>
  );
};
