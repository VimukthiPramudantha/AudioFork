import React, { useState } from "react";
import { HotkeysModal } from "../HotkeysModal";

export const HotkeysSettingSection: React.FC = () => {
  const [showHotkeysModal, setShowHotkeysModal] = useState(false);

  return (
    <>
      <div
        className="settings-row"
        style={{ marginTop: 12, cursor: "pointer" }}
        onClick={() => setShowHotkeysModal(true)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setShowHotkeysModal(true);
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
