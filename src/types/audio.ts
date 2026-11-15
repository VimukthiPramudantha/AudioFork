export interface AudioDevice {
  id: string;
  name: string;
  isDefault: boolean;
  icon?: string;
}

export interface AppSession {
  pid: number;
  appName: string;
  processName: string;
  icon?: string;
  volume: number; // 0.0 to 1.0
  isMuted: boolean;
  currentDeviceId?: string;
}
