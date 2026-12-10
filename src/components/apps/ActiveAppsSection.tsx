import React, { useState, useMemo, useRef, useLayoutEffect } from "react";
import { AppSession, AudioDevice } from "../../types/audio";
import { handleVolumeWheel } from "../../utils/volumeWheel";

interface ActiveAppsSectionProps {
  sessions: AppSession[];
  playbackDevices: AudioDevice[];
  onVolumeChange: (pid: number, volume: number) => void;
  onToggleMute: (pid: number, currentMuted: boolean) => void;
  onMuteAll: (mute: boolean) => void;
  onStartDrag: (session: AppSession, clientX: number, clientY: number) => void;
  draggingSession: AppSession | null;
}

/** Returns initials for an app name */
function initials(name: string): string {
  return (
    name
      .split(/[\s.\-_]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || "")
      .join("") || "AP"
  );
}

/** Deterministic background colour from string */
const COLORS = [
  "#0058bc","#4c4aca","#006b27","#d97706","#0096c7","#8b5cf6",
  "#059669","#dc2626","#7c3aed","#2563eb",
];
function colorFor(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return COLORS[h % COLORS.length];
}

function sliderBg(value: number, color = "#0058bc"): string {
  return `linear-gradient(to right, ${color} ${value * 100}%, #e3e2e7 ${value * 100}%)`;
}

export const ActiveAppsSection: React.FC<ActiveAppsSectionProps> = ({
  sessions,
  playbackDevices,
  onVolumeChange,
  onToggleMute,
  onMuteAll,
  onStartDrag,
  draggingSession,
}) => {
  const [isExpanded, setIsExpanded] = useState(true);
  const [filterActiveOnly, setFilterActiveOnly] = useState(false);
  const prevTopsRef = useRef<Map<number, number>>(new Map());
  const listRef = useRef<HTMLDivElement | null>(null);

  const visibleSessions = useMemo(
    () => (filterActiveOnly ? sessions.filter((s) => s.state === "Active") : sessions),
    [sessions, filterActiveOnly]
  );

  // Sort apps to match their connected device's position (top device -> top, bottom device -> bottom)
  const orderedSessions = useMemo(() => {
    const deviceOrder = new Map<string, number>();
    playbackDevices.forEach((d, i) => deviceOrder.set(d.id, i));
    return [...visibleSessions].sort((a, b) => {
      const idxA = a.currentDeviceId !== undefined ? (deviceOrder.get(a.currentDeviceId) ?? 9999) : 9999;
      const idxB = b.currentDeviceId !== undefined ? (deviceOrder.get(b.currentDeviceId) ?? 9999) : 9999;
      return idxA - idxB;
    });
  }, [visibleSessions, playbackDevices]);

  const allMuted = orderedSessions.length > 0 && orderedSessions.every((s) => s.isMuted);

  const activeSessions = orderedSessions.filter((s) => s.state === "Active");
  const isStacked = orderedSessions.length > 1 && !isExpanded;

  const orderedPidsKey = orderedSessions.map((s) => s.pid).join(",");

  useLayoutEffect(() => {
    const listEl = listRef.current;
    if (!listEl || isStacked) {
      prevTopsRef.current.clear();
      return;
    }

    const listTop = listEl.getBoundingClientRect().top;
    const cards = Array.from(listEl.querySelectorAll<HTMLElement>("[data-app-pid]"));
    const nextTops = new Map<number, number>();

    cards.forEach((el) => {
      const pid = Number(el.dataset.appPid);
      const relTop = el.getBoundingClientRect().top - listTop;
      nextTops.set(pid, relTop);

      const prevTop = prevTopsRef.current.get(pid);
      if (prevTop !== undefined) {
        const dy = prevTop - relTop;
        if (Math.abs(dy) > 1) {
          el.style.transition = "none";
          el.style.transform = `translateY(${dy}px)`;
          requestAnimationFrame(() => {
            el.style.transition = "transform 320ms cubic-bezier(0.22, 1, 0.36, 1)";
            el.style.transform = "translateY(0)";
          });
        }
      }
    });

    prevTopsRef.current = nextTops;
  }, [orderedPidsKey, isStacked]);

  const handlePointerDown = (e: React.PointerEvent, session: AppSession) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;

    const onMove = (ev: PointerEvent) => {
      if (Math.hypot(ev.clientX - startX, ev.clientY - startY) > 6) {
        cleanup();
        onStartDrag(session, ev.clientX, ev.clientY);
      }
    };
    const onUp = () => cleanup();
    const cleanup = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  return (
    <section className="section-card">
      {/* Header */}
      <div className="section-header">
        <div className="section-header-left">
          <div className="section-icon primary">
            <span className="material-symbols-outlined">apps</span>
          </div>
          <div>
            <div className="section-title">Active Apps</div>
            <div className="section-subtitle">Applications currently producing audio</div>
          </div>
        </div>
        <div className="section-header-right">
          <span className="badge badge-primary">{activeSessions.length} Playing</span>
          {sessions.length > 1 && (
            <button
              className="btn-set-default"
              onClick={() => setIsExpanded((p) => !p)}
              title={isExpanded ? "Stack apps" : "Expand all apps"}
            >
              {isExpanded ? "Stack" : `Expand (${sessions.length})`}
            </button>
          )}
          <button
            className="icon-btn"
            title={allMuted ? "Unmute all apps" : "Mute all apps"}
            onClick={() => onMuteAll(!allMuted)}
            style={allMuted ? { color: "var(--red)", background: "var(--red-bg)" } : undefined}
          >
            <span className="material-symbols-outlined">
              {allMuted ? "volume_up" : "volume_off"}
            </span>
          </button>
          <button
            className="icon-btn"
            title={filterActiveOnly ? "Show all apps" : "Show playing apps only"}
            onClick={() => setFilterActiveOnly((p) => !p)}
            style={filterActiveOnly ? { color: "var(--primary)", background: "var(--primary-bg)" } : undefined}
          >
            <span className="material-symbols-outlined">filter_list</span>
          </button>
        </div>
      </div>

      {/* Drag hint */}
      <div className="drag-hint">
        <span className="material-symbols-outlined">drag_indicator</span>
        Drag any app card onto an output endpoint to route its audio
      </div>

      {/* App list (stacked or expanded) */}
      <div
        ref={listRef}
        className={`app-list${isStacked ? " is-stacked" : ""}`}
        onClick={() => {
          if (isStacked) setIsExpanded(true);
        }}
      >
        {orderedSessions.length === 0 ? (
          <div style={{ padding: "24px", textAlign: "center", color: "var(--text-muted)", fontSize: 12 }}>
            No active audio sessions found
          </div>
        ) : (
          orderedSessions.map((session, idx) => {
            const color = colorFor(session.appName);
            const vol = session.volume ?? 0;
            const pct = Math.round(vol * 100);
            const routedDevice = playbackDevices.find(
              (d) => d.id === session.currentDeviceId
            );
            const isDragging = draggingSession?.pid === session.pid;

            // When stacked, only render top 3 cards visually
            if (isStacked && idx > 2) return null;

            const stackStyle: React.CSSProperties | undefined = isStacked
              ? {
                  position: idx === 0 ? "relative" : "absolute",
                  top: idx === 0 ? 0 : idx * 10,
                  left: 0,
                  right: 0,
                  zIndex: sessions.length - idx,
                  transform: idx === 0 ? "none" : `scale(${1 - idx * 0.03})`,
                  transformOrigin: "top center",
                  opacity: idx === 0 ? 1 : 1 - idx * 0.15,
                  boxShadow: "0 4px 12px rgba(0, 0, 0, 0.08), 0 1px 3px rgba(0, 0, 0, 0.06)",
                  pointerEvents: idx === 0 ? "auto" : "none",
                }
              : undefined;

            return (
              <div
                key={session.pid}
                className={`app-card${isDragging ? " dragging" : ""}`}
                style={stackStyle}
                data-app-pid={session.pid}
              >
                {/* Top row: round icon + name + drag handle */}
                <div className="app-card-top">
                  <div
                    className="app-icon-wrap initials"
                    style={{ background: color }}
                  >
                    {session.icon ? (
                      <img src={session.icon} alt={session.appName} draggable={false} />
                    ) : (
                      initials(session.appName)
                    )}
                  </div>

                  <div className="app-card-info">
                    <div className="app-card-name-row">
                      <span className="app-card-name">{session.appName}</span>
                      <span className="format-badge">
                        PID {session.pid}
                      </span>
                    </div>
                    <div className="app-card-sub">{session.processName}</div>
                  </div>

                  <span
                    className="material-symbols-outlined app-drag-handle"
                    title="Drag to route"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      handlePointerDown(e, session);
                    }}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData("text/plain", String(session.pid));
                      e.dataTransfer.effectAllowed = "move";
                    }}
                  >
                    drag_indicator
                  </span>
                </div>

                {/* Target row (no dropdown) + playing bars */}
                <div className={`app-routed-row${!routedDevice ? " unassigned" : ""}`}>
                  <div className="app-routed-left">
                    <span className="material-symbols-outlined">near_me</span>
                    <span>Target:</span>
                    <span className="app-routed-device">
                      {routedDevice ? routedDevice.name : "System Default"}
                    </span>
                  </div>
                  {session.state === "Active" && !session.isMuted && (
                    <div className="vu-mini" aria-label="Playing audio">
                      {[8, 12, 6, 10, 4].map((h, i) => (
                        <span
                          key={i}
                          style={{ height: h }}
                        />
                      ))}
                    </div>
                  )}
                </div>

                {/* Volume row */}
                <div className="vol-row">
                  <button
                    className={`mute-btn${session.isMuted ? " is-muted" : ""}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleMute(session.pid, session.isMuted);
                    }}
                    title={session.isMuted ? "Unmute" : "Mute"}
                  >
                    <span className="material-symbols-outlined">
                      {session.isMuted ? "volume_off" : "volume_down"}
                    </span>
                  </button>

                  <input
                    type="range"
                    min={0} max={1} step={0.01}
                    value={vol}
                    style={{ background: sliderBg(vol, "#0070eb"), flex: 1 }}
                    onChange={(e) => {
                      e.stopPropagation();
                      onVolumeChange(session.pid, parseFloat(e.target.value));
                    }}
                    onWheel={(e) => {
                      e.stopPropagation();
                      handleVolumeWheel(e, vol, (next) => onVolumeChange(session.pid, next));
                    }}
                    onClick={(e) => e.stopPropagation()}
                  />

                  <span className="vol-pct">{session.isMuted ? "Muted" : `${pct}%`}</span>
                </div>
              </div>
            );
          })
        )}
        {isStacked && (
          <div className="stack-count-pill">
            +{sessions.length - 1} more {sessions.length - 1 === 1 ? "app" : "apps"} behind · Click to expand
          </div>
        )}
      </div>
    </section>
  );
};
