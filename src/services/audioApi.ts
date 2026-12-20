import { invoke } from "@tauri-apps/api/core";
import { AudioDevice, AppSession } from "../types/audio";

export async function getAudioDevices(): Promise<AudioDevice[]> {
  return await invoke<AudioDevice[]>("get_audio_devices");
}

export async function setDefaultAudioDevice(deviceId: string): Promise<void> {
  return await invoke<void>("set_default_audio_device", { deviceId });
}

export async function setDeviceVolume(deviceId: string, volume: number): Promise<void> {
  return await invoke<void>("set_device_volume", { deviceId, volume });
}

export async function setDeviceMute(deviceId: string, mute: boolean): Promise<void> {
  return await invoke<void>("set_device_mute", { deviceId, mute });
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

export async function getMicSessions(): Promise<AppSession[]> {
  return await invoke<AppSession[]>("get_mic_sessions");
}

export async function setMicAppVolume(pid: number, volume: number): Promise<void> {
  return await invoke<void>("set_mic_app_volume", { pid, volume });
}

export async function setMicAppMute(pid: number, mute: boolean): Promise<void> {
  return await invoke<void>("set_mic_app_mute", { pid, mute });
}
