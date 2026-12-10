import React from "react";

export function handleVolumeWheel(
  e: React.WheelEvent<HTMLInputElement>,
  currentVolume: number,
  onChange: (nextVolume: number) => void,
  step = 0.04
) {
  if (e.deltaY === 0) return;
  const delta = e.deltaY < 0 ? step : -step;
  const next = Math.min(1, Math.max(0, Math.round((currentVolume + delta) * 100) / 100));
  if (next !== currentVolume) {
    onChange(next);
  }
}
