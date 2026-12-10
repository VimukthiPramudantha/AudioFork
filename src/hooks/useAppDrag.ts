import { useState, useEffect, useCallback } from "react";
import { AppSession } from "../types/audio";

export function useAppDrag(onRoute: (pid: number, deviceId: string) => void) {
  const [draggingSession, setDraggingSession] = useState<AppSession | null>(null);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [hoveredDeviceId, setHoveredDeviceId] = useState<string | null>(null);

  const handleStartAppDrag = useCallback(
    (session: AppSession, clientX: number, clientY: number) => {
      setDraggingSession(session);
      setDragPos({ x: clientX, y: clientY });
    },
    []
  );

  useEffect(() => {
    if (!draggingSession) return;

    const findDropTarget = (x: number, y: number) => {
      for (const el of document.elementsFromPoint(x, y)) {
        const deviceEl = (el as HTMLElement).closest?.(
          "[data-drop-device-id]"
        ) as HTMLElement | null;
        if (deviceEl) return deviceEl.dataset.dropDeviceId!;
      }
      return null;
    };

    const onMove = (e: PointerEvent) => {
      setDragPos({ x: e.clientX, y: e.clientY });
      setHoveredDeviceId(findDropTarget(e.clientX, e.clientY));
    };

    const onUp = (e: PointerEvent) => {
      const target = findDropTarget(e.clientX, e.clientY);
      if (target) onRoute(draggingSession.pid, target);
      setDraggingSession(null);
      setDragPos(null);
      setHoveredDeviceId(null);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [draggingSession, onRoute]);

  return {
    draggingSession,
    dragPos,
    hoveredDeviceId,
    handleStartAppDrag,
  };
}
