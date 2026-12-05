import React, { useRef } from "react";
import { AudioDevice, AppSession } from "../../types/audio";
import { ConnectionLinesOverlay } from "./ConnectionLinesOverlay";

interface NodeGraphViewProps {
  sessions: AppSession[];
  devices: AudioDevice[];
}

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

const COLORS = [
  "#0058bc", "#4c4aca", "#006b27", "#d97706", "#0096c7", "#8b5cf6",
  "#059669", "#dc2626", "#7c3aed", "#2563eb",
];
function colorFor(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return COLORS[h % COLORS.length];
}

function getDeviceIcon(device: AudioDevice): string {
  const n = device.name.toLowerCase();
  if (n.includes("headphone") || n.includes("headset") || n.includes("airpod")) return "headphones";
  if (n.includes("hdmi") || n.includes("display") || n.includes("monitor")) return "desktop_mac";
  return "speaker_2";
}

export const NodeGraphView: React.FC<NodeGraphViewProps> = ({ sessions, devices }) => {
  const graphRef = useRef<HTMLDivElement | null>(null);
  const renderDevices = devices.filter((d) => d.deviceType === "render");

  return (
    <section className="section-card node-graph-card">
      <div className="section-header">
        <div className="section-header-left">
          <div className="section-icon primary">
            <span className="material-symbols-outlined">account_tree</span>
          </div>
          <div>
            <div className="section-title">Audio Routing Node Graph</div>
            <div className="section-subtitle">Visual map of active applications and their connected output devices</div>
          </div>
        </div>
        <div className="section-header-right">
          <span className="badge badge-primary">{sessions.length} Apps</span>
          <span className="badge badge-green">{renderDevices.length} Devices</span>
        </div>
      </div>

      <div className="node-graph-canvas" ref={graphRef}>
        <ConnectionLinesOverlay containerRef={graphRef} sessions={sessions} />

        {/* Left Column: Apps */}
        <div className="node-graph-col">
          <div className="node-graph-col-title">Applications</div>
          {sessions.length === 0 ? (
            <div className="node-graph-empty">No active apps</div>
          ) : (
            sessions.map((s) => {
              const color = colorFor(s.appName);
              return (
                <div key={s.pid} className="graph-node graph-node-app" data-app-pid={s.pid}>
                  <div className="app-icon-wrap initials" style={{ background: color, width: 32, height: 32, fontSize: 11 }}>
                    {s.icon ? (
                      <img src={s.icon} alt={s.appName} draggable={false} />
                    ) : (
                      initials(s.appName)
                    )}
                  </div>
                  <div className="graph-node-info">
                    <span className="graph-node-name">{s.appName}</span>
                    <span className="graph-node-sub">PID {s.pid}</span>
                  </div>
                  <span className="graph-port graph-port-out" />
                </div>
              );
            })
          )}
        </div>

        {/* Right Column: Output Devices */}
        <div className="node-graph-col">
          <div className="node-graph-col-title">Output Devices</div>
          {renderDevices.length === 0 ? (
            <div className="node-graph-empty">No output devices</div>
          ) : (
            renderDevices.map((d) => (
              <div key={d.id} className="graph-node graph-node-device" data-drop-device-id={d.id}>
                <span className="graph-port graph-port-in" />
                <div className="endpoint-icon-wrap primary" style={{ width: 32, height: 32 }}>
                  <span className="material-symbols-outlined" style={{ fontSize: 17 }}>
                    {getDeviceIcon(d)}
                  </span>
                </div>
                <div className="graph-node-info">
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <span className="graph-node-name">{d.name}</span>
                    {d.isDefault && <span className="default-pill">DEFAULT</span>}
                  </div>
                  <span className="graph-node-sub">{d.state}</span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </section>
  );
};
