import React from "react";
import { MenuItem } from "./bottom-menu";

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

export const MicIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 18 18" {...props}>
    <g fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" stroke="currentColor">
      <rect x="6.25" y="1.75" width="5.5" height="9.5" rx="2.75" />
      <path d="M3.75,7.75v1a5.25,5.25 0 0,0 10.5,0v-1" />
      <line x1="9" y1="14" x2="9" y2="16.25" />
      <line x1="6.5" y1="16.25" x2="11.5" y2="16.25" />
    </g>
  </svg>
);

export const SpeakerIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 18 18" {...props}>
    <g fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" stroke="currentColor">
      <polygon points="2.75 6.25 6.25 6.25 10.25 2.75 10.25 15.25 6.25 11.75 2.75 11.75 2.75 6.25" />
      <path d="M13.25 6.25c1.1 1.1 1.1 4.4 0 5.5" />
      <path d="M15.25 4c2.2 2.2 2.2 7.8 0 10" />
    </g>
  </svg>
);

export const GridIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 18 18" {...props}>
    <g fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" stroke="currentColor">
      <rect x="2.5" y="2.5" width="5" height="5" rx="1" />
      <rect x="10.5" y="2.5" width="5" height="5" rx="1" />
      <rect x="2.5" y="10.5" width="5" height="5" rx="1" />
      <rect x="10.5" y="10.5" width="5" height="5" rx="1" />
    </g>
  </svg>
);

export const AppIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 18 18" {...props}>
    <g fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" stroke="currentColor">
      <circle cx="9" cy="9" r="6.75" />
      <polygon points="7.5 6.5 12 9 7.5 11.5 7.5 6.5" />
    </g>
  </svg>
);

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
