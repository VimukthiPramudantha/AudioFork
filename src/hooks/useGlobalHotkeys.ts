import { useEffect } from "react";
import { listen } from "@tauri-apps/api/event";
import toast from "react-hot-toast";

export interface HotkeyConfig {
  micMuteShortcut: string | null;
  cycleOutputShortcut: string | null;
  routeAllToDefaultShortcut: string | null;
  favoriteOutputs: string[];
}

interface HotkeyActionEvent {
  kind: "mic-mute" | "cycle-output" | "route-all" | "error";
  message: string;
  muted?: boolean | null;
  deviceName?: string | null;
}

export function useGlobalHotkeys(onRefresh?: () => void) {
  useEffect(() => {
    let unlisten: (() => void) | undefined;

    listen<HotkeyActionEvent>("hotkey-action", (event) => {
      const { kind, message, muted } = event.payload;
      if (kind === "error") {
        toast.error(message, { duration: 2500 });
        return;
      }
      if (kind === "mic-mute") {
        toast(message, {
          icon: muted ? "🔇" : "🎙️",
          duration: 2000,
        });
      } else if (kind === "cycle-output") {
        toast(message, {
          icon: "🔊",
          duration: 2000,
        });
      } else if (kind === "route-all") {
        toast(message, {
          icon: "🔀",
          duration: 2200,
        });
      }
      onRefresh?.();
    }).then((fn) => {
      unlisten = fn;
    });

    return () => {
      unlisten?.();
    };
  }, [onRefresh]);
}
