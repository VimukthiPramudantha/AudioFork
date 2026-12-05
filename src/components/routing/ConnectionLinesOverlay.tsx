import React, { useEffect, useState, useCallback } from "react";
import { AppSession } from "../../types/audio";

interface ConnectionLinesOverlayProps {
  containerRef: React.RefObject<HTMLDivElement | null>;
  sessions: AppSession[];
}

interface LinePath {
  pid: number;
  d: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export const ConnectionLinesOverlay: React.FC<ConnectionLinesOverlayProps> = ({
  containerRef,
  sessions,
}) => {
  const [lines, setLines] = useState<LinePath[]>([]);
  const [size, setSize] = useState({ w: 0, h: 0 });

  const computeLines = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;

    const cRect = container.getBoundingClientRect();
    setSize({ w: cRect.width, h: cRect.height });

    const nextLines: LinePath[] = [];
    for (const s of sessions) {
      if (!s.currentDeviceId) continue;
      const appEl = container.querySelector(
        `[data-app-pid="${s.pid}"]`
      ) as HTMLElement | null;
      const devEl = container.querySelector(
        `[data-drop-device-id="${CSS.escape(s.currentDeviceId)}"]`
      ) as HTMLElement | null;

      if (!appEl || !devEl) continue;

      const aRect = appEl.getBoundingClientRect();
      const dRect = devEl.getBoundingClientRect();

      // Skip if either element is hidden/collapsed
      if (aRect.width === 0 || dRect.width === 0) continue;

      const x1 = aRect.right - cRect.left;
      const y1 = aRect.top + aRect.height / 2 - cRect.top;
      const x2 = dRect.left - cRect.left;
      const y2 = dRect.top + dRect.height / 2 - cRect.top;

      // Snake-like S-curve cubic bezier
      const dx = Math.max(Math.abs(x2 - x1) * 0.55, 48);
      const d = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;

      nextLines.push({ pid: s.pid, d, x1, y1, x2, y2 });
    }
    setLines(nextLines);
  }, [containerRef, sessions]);

  useEffect(() => {
    computeLines();
    const container = containerRef.current;
    if (!container) return;

    const ro = new ResizeObserver(() => computeLines());
    ro.observe(container);

    const mo = new MutationObserver(() => computeLines());
    mo.observe(container, { childList: true, subtree: true });

    const onTransitionEnd = () => computeLines();
    container.addEventListener("transitionend", onTransitionEnd);
    window.addEventListener("resize", computeLines);

    let rafId = 0;
    const start = performance.now();
    const tick = (now: number) => {
      computeLines();
      if (now - start < 360) {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      mo.disconnect();
      container.removeEventListener("transitionend", onTransitionEnd);
      window.removeEventListener("resize", computeLines);
    };
  }, [computeLines, containerRef]);

  if (lines.length === 0 || size.w === 0) return null;

  return (
    <svg
      className="connection-lines-svg"
      width={size.w}
      height={size.h}
      viewBox={`0 0 ${size.w} ${size.h}`}
      aria-hidden="true"
    >
      {lines.map((line) => (
        <g key={line.pid}>
          <path
            d={line.d}
            className="connection-snake-line"
            fill="none"
          />
          <circle cx={line.x1} cy={line.y1} r={3} className="connection-dot" />
          <circle cx={line.x2} cy={line.y2} r={3} className="connection-dot" />
        </g>
      ))}
    </svg>
  );
};
