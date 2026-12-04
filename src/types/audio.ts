export type DeviceType = "render" | "capture";
export type DeviceState = "Active" | "Disabled" | "NotPresent" | "Unplugged";

export interface AudioDevice {
  id: string;
  name: string;
  isDefault: boolean;
  deviceType: DeviceType;
  state: DeviceState;
  icon?: string;
  volume?: number; // 0.0 to 1.0 (device master volume)
  isMuted?: boolean;
  batteryLevel?: number; // 0 to 100, if device runs on battery
}

export interface AppSession {
  pid: number;
  appName: string;
  processName: string;
  icon?: string;
  volume: number; // 0.0 to 1.0
  isMuted: boolean;
  currentDeviceId?: string;
  state: "Active" | "Inactive" | "Expired";
}
