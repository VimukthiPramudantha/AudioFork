import React, { useState } from "react";
import { DarkModeSettingRow } from "./settings/DarkModeSettingRow";
import { StartupSettingRow } from "./settings/StartupSettingRow";
import { AppUpdateSettingRow } from "./settings/AppUpdateSettingRow";
import { HotkeysSettingSection } from "./settings/HotkeysSettingSection";
import { WirelessRoutingSettingSection } from "./settings/WirelessRoutingSettingSection";
import { HotkeysModal } from "./HotkeysModal";
import { WirelessRoutingModal } from "./WirelessRoutingModal";
import { AudioDevice } from "../../types/audio";
import type { UpdaterProgress, UpdaterStatus } from "../../hooks/useAppUpdate";

interface SettingsModalProps {
  darkMode: boolean;
  onToggleDarkMode: (dark: boolean) => void;
  currentVersion: string | null;
  updateStatus: UpdaterStatus;
  updateProgress: UpdaterProgress;
  updateError: string | null;
  updateAvailable: boolean;
  latestVersion: string | null;
  isUpdating: boolean;
  onCheckForUpdates: (manual?: boolean) => Promise<boolean>;
  onInstallUpdate: () => void;
  outputDevices: AudioDevice[];
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  darkMode,
  onToggleDarkMode,
  currentVersion,
  updateStatus,
  updateProgress,
  updateError,
  updateAvailable,
  latestVersion,
  isUpdating,
  onCheckForUpdates,
  onInstallUpdate,
  outputDevices,
  onClose,
}) => {
  const [showHotkeys, setShowHotkeys] = useState(false);
  const [showWirelessRouting, setShowWirelessRouting] = useState(false);

  if (showHotkeys) {
    return <HotkeysModal onClose={() => setShowHotkeys(false)} />;
  }

  if (showWirelessRouting) {
    return (
      <WirelessRoutingModal
        outputDevices={outputDevices}
        onClose={() => setShowWirelessRouting(false)}
      />
    );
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
          currentVersion={currentVersion}
          status={updateStatus}
          progress={updateProgress}
          error={updateError}
          updateAvailable={updateAvailable}
          latestVersion={latestVersion}
          isUpdating={isUpdating}
          onCheckForUpdates={onCheckForUpdates}
          onInstallUpdate={onInstallUpdate}
        />

        <HotkeysSettingSection onOpen={() => setShowHotkeys(true)} />

        <WirelessRoutingSettingSection
          outputDevices={outputDevices}
          onOpen={() => setShowWirelessRouting(true)}
        />

        <StartupSettingRow />
      </div>
    </div>
  );
};
