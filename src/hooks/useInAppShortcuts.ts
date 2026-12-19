import { useEffect } from "react";
import type { NavTab } from "../App";

export interface ShortcutDefinition {
  id: string;
  category: "Navigation" | "Actions";
  keys: string[];
  description: string;
}

export const IN_APP_SHORTCUTS: ShortcutDefinition[] = [
  {
    id: "cycle-tab-next",
    category: "Navigation",
    keys: ["Ctrl", "Tab"],
    description: "Next sidebar tab",
  },
  {
    id: "cycle-tab-prev",
    category: "Navigation",
    keys: ["Ctrl", "Shift", "Tab"],
    description: "Previous sidebar tab",
  },
  {
    id: "jump-tab",
    category: "Navigation",
    keys: ["Ctrl", "1–4"],
    description: "Jump to All Devices, Sounds, Microphone, or App Sessions",
  },
  {
    id: "toggle-view",
    category: "Navigation",
    keys: ["Ctrl", "G"],
    description: "Toggle Matrix / Node Graph view",
  },
  {
    id: "toggle-sidebar",
    category: "Navigation",
    keys: ["Ctrl", "B"],
    description: "Expand / collapse sidebar",
  },
  {
    id: "focus-search",
    category: "Actions",
    keys: ["Ctrl", "F", "/", "/"],
    description: "Focus search bar",
  },
  {
    id: "refresh",
    category: "Actions",
    keys: ["Ctrl", "R", "/", "F5"],
    description: "Refresh audio devices and sessions",
  },
  {
    id: "toggle-equalizer",
    category: "Actions",
    keys: ["Ctrl", "E"],
    description: "Open / close Equalizer modal",
  },
  {
    id: "toggle-settings",
    category: "Actions",
    keys: ["Ctrl", ","],
    description: "Open / close Settings modal",
  },
  {
    id: "escape",
    category: "Actions",
    keys: ["Esc"],
    description: "Close open modals or clear search filter",
  },
];

const NAV_TABS: NavTab[] = ["all", "sounds", "mic", "apps"];

interface UseInAppShortcutsOptions {
  activeTab: NavTab;
  showSettings: boolean;
  showEqualizer: boolean;
  searchQuery: string;
  onTabChange: (tab: NavTab) => void;
  onToggleViewMode: () => void;
  onToggleSidebar: () => void;
  onFocusSearch: () => void;
  onClearSearch: () => void;
  onRefresh: () => void;
  onToggleEqualizer: () => void;
  onToggleSettings: () => void;
  onCloseModals: () => void;
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    target.isContentEditable
  );
}

export function useInAppShortcuts({
  activeTab,
  showSettings,
  showEqualizer,
  searchQuery,
  onTabChange,
  onToggleViewMode,
  onToggleSidebar,
  onFocusSearch,
  onClearSearch,
  onRefresh,
  onToggleEqualizer,
  onToggleSettings,
  onCloseModals,
}: UseInAppShortcutsOptions) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const ctrl = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      const editable = isEditableTarget(e.target);

      // Esc always works: close open modals first, otherwise clear search
      if (e.key === "Escape") {
        if (showSettings || showEqualizer) {
          e.preventDefault();
          onCloseModals();
        } else if (searchQuery) {
          e.preventDefault();
          onClearSearch();
          if (e.target instanceof HTMLElement) {
            e.target.blur();
          }
        } else if (editable && e.target instanceof HTMLElement) {
          e.target.blur();
        }
        return;
      }

      // Refresh: F5 or Ctrl+R
      if (e.key === "F5" || (ctrl && key === "r")) {
        e.preventDefault();
        onRefresh();
        return;
      }

      // Focus search: Ctrl+F (works even from inputs) or "/" (only outside inputs)
      if ((ctrl && key === "f") || (!ctrl && !e.altKey && !editable && e.key === "/")) {
        e.preventDefault();
        onFocusSearch();
        return;
      }

      // Ctrl + Tab / Ctrl + Shift + Tab: Cycle sidebar tabs
      if (ctrl && e.key === "Tab") {
        e.preventDefault();
        const idx = NAV_TABS.indexOf(activeTab);
        const nextIdx = e.shiftKey
          ? (idx - 1 + NAV_TABS.length) % NAV_TABS.length
          : (idx + 1) % NAV_TABS.length;
        onTabChange(NAV_TABS[nextIdx]);
        return;
      }

      // Ctrl + 1..4: Jump directly to a tab
      if (ctrl && !e.shiftKey && !e.altKey && ["1", "2", "3", "4"].includes(e.key)) {
        e.preventDefault();
        onTabChange(NAV_TABS[Number(e.key) - 1]);
        return;
      }

      // Ctrl + G: Toggle Matrix / Node Graph
      if (ctrl && !e.shiftKey && !e.altKey && key === "g") {
        e.preventDefault();
        onToggleViewMode();
        return;
      }

      // Ctrl + B: Expand / collapse sidebar
      if (ctrl && !e.shiftKey && !e.altKey && key === "b") {
        e.preventDefault();
        onToggleSidebar();
        return;
      }

      // Ctrl + E: Toggle Equalizer modal
      if (ctrl && !e.shiftKey && !e.altKey && key === "e") {
        e.preventDefault();
        onToggleEqualizer();
        return;
      }

      // Ctrl + ,: Toggle Settings modal
      if (ctrl && !e.shiftKey && !e.altKey && e.key === ",") {
        e.preventDefault();
        onToggleSettings();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    activeTab,
    showSettings,
    showEqualizer,
    searchQuery,
    onTabChange,
    onToggleViewMode,
    onToggleSidebar,
    onFocusSearch,
    onClearSearch,
    onRefresh,
    onToggleEqualizer,
    onToggleSettings,
    onCloseModals,
  ]);
}
