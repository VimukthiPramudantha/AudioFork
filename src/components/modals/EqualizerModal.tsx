import React from "react";

interface EqualizerModalProps {
  bands: number[];
  onChangeBand: (index: number, value: number) => void;
  onReset: () => void;
  onClose: () => void;
}

const BAND_LABELS = ["60 Hz", "230 Hz", "910 Hz", "3.6 kHz", "14 kHz"];

export const EqualizerModal: React.FC<EqualizerModalProps> = ({
  bands,
  onChangeBand,
  onReset,
  onClose,
}) => {
  return (
    <div className="settings-backdrop" onClick={onClose}>
      <div
        className="settings-modal"
        style={{ width: 420 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="settings-modal-header">
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span
              className="material-symbols-outlined"
              style={{ color: "var(--primary)", fontSize: 20 }}
            >
              equalizer
            </span>
            <span className="settings-modal-title">5-Band Equalizer</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <button className="btn-set-default" onClick={onReset}>
              Reset
            </button>
            <button className="icon-btn" onClick={onClose} title="Close">
              <span className="material-symbols-outlined">close</span>
            </button>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {BAND_LABELS.map((label, idx) => (
            <div key={label} style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <span
                style={{
                  width: 52,
                  fontSize: 11,
                  fontWeight: 600,
                  color: "var(--text-secondary)",
                }}
              >
                {label}
              </span>
              <input
                type="range"
                min={-12}
                max={12}
                step={1}
                value={bands[idx]}
                onChange={(e) => onChangeBand(idx, Number(e.target.value))}
                style={{ flex: 1 }}
              />
              <span
                style={{
                  width: 44,
                  textAlign: "right",
                  fontSize: 11,
                  fontFamily: "monospace",
                  color: "var(--text)",
                }}
              >
                {bands[idx] > 0 ? `+${bands[idx]}` : bands[idx]} dB
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
