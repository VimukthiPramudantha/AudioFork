import React, { useState } from "react";
import { HotkeysModal } from "../HotkeysModal";

interface HotkeysSettingSectionProps {
  onOpen?: () => void;
}

export const HotkeysSettingSection: React.FC<HotkeysSettingSectionProps> = ({
  onOpen,
}) => {
  const [showHotkeysModal, setShowHotkeysModal] = useState(false);

  const handleOpen = () => {
    if (onOpen) onOpen();
    else setShowHotkeysModal(true);
  };

  return (
    <>
      <div
        className="settings-row"
        style={{ marginTop: 12, cursor: "pointer" }}
        onClick={handleOpen}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            handleOpen();
          }
        }}
      >
        <div>
          <div className="settings-row-title">HotKeys</div>
          <div className="settings-row-sub">
            View in-app keyboard shortcuts
          </div>
        </div>
        <span
          className="material-symbols-outlined"
          style={{
            color: "var(--text-muted, var(--text))",
            fontSize: 20,
          }}
        >
          open_in_new
        </span>
      </div>

      {showHotkeysModal && (
        <HotkeysModal onClose={() => setShowHotkeysModal(false)} />
      )}
    </>
  );
};
