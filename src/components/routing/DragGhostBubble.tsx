import React from "react";
import { AppSession } from "../../types/audio";

interface DragGhostBubbleProps {
  session: AppSession;
  position: { x: number; y: number };
}

export const DragGhostBubble: React.FC<DragGhostBubbleProps> = ({
  session,
  position,
}) => {
  const initials =
    session.appName
      .split(/[\s.\-_]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || "")
      .join("") || "AP";

  return (
    <div
      className="drag-ghost-bubble"
      style={{ left: position.x, top: position.y }}
    >
      <div className="drag-ghost-circle">
        {session.icon ? (
          <img src={session.icon} alt={session.appName} draggable={false} />
        ) : (
          initials
        )}
      </div>
      <span className="drag-ghost-label">{session.appName}</span>
    </div>
  );
};
