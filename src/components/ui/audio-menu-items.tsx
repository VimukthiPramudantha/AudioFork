import { MenuItem } from "./bottom-menu";
import { AppIcon, GridIcon, MicIcon, SpeakerIcon } from "./audio-icons";

export type NavTab = "all" | "sounds" | "mic" | "apps";

export interface AudioNavIconsProps {
  tab: NavTab;
  counts: {
    all: number;
    sounds: number;
    mic: number;
    apps: number;
  };
  onSelectTab: (tab: NavTab) => void;
}

export function getAudioMenuItems(
  counts: { all: number; sounds: number; mic: number; apps: number },
  onSelect: (tab: NavTab) => void
): MenuItem[] {
  return [
    {
      id: "all",
      label: "All Devices",
      icon: GridIcon,
      badge: counts.all,
      onClick: () => onSelect("all"),
    },
    {
      id: "sounds",
      label: "Sounds (Outputs)",
      icon: SpeakerIcon,
      badge: counts.sounds,
      onClick: () => onSelect("sounds"),
    },
    {
      id: "mic",
      label: "Mic (Inputs)",
      icon: MicIcon,
      badge: counts.mic,
      onClick: () => onSelect("mic"),
    },
    {
      id: "apps",
      label: "App Sessions",
      icon: AppIcon,
      badge: counts.apps,
      onClick: () => onSelect("apps"),
    },
  ];
}
