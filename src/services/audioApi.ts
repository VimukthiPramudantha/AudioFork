import { invoke } from "@tauri-apps/api/core";
import { AudioDevice, AppSession } from "../types/audio";

export async function getAudioDevices(): Promise<AudioDevice[]> {
  return await invoke<AudioDevice[]>("get_audio_devices");
}

export async function setDefaultAudioDevice(deviceId: string): Promise<void> {
  return await invoke<void>("set_default_audio_device", { deviceId });
}

export async function getAppSessions(): Promise<AppSession[]> {
  return await invoke<AppSession[]>("get_app_sessions");
}

export async function routeAppToDevice(pid: number, deviceId: string): Promise<void> {
  return await invoke<void>("route_app_to_device", { pid, deviceId });
}

export async function setAppVolume(pid: number, volume: number): Promise<void> {
  return await invoke<void>("set_app_volume", { pid, volume });
}

export async function setAppMute(pid: number, mute: boolean): Promise<void> {
  return await invoke<void>("set_app_mute", { pid, mute });
}
