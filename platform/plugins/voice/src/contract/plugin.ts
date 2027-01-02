import type { PermissionState, PluginListenerHandle } from '@capacitor/core';

export interface Named {
  readonly id: string;
}

export interface Loudness {
  readonly from: number;
  readonly peaks: ReadonlyArray<number>;
}

export interface CaptureStatus {
  readonly frames: number;
  readonly state: 'Recording' | 'Paused' | 'Stopped' | 'Elsewhere';
  readonly wave: Loudness;
}

export interface Sound extends Named {
  readonly start: number;
  readonly length: number;
}

export interface Part extends Named {
  readonly from: number;
  readonly to: number;
  readonly isFirst: boolean;
  readonly isLast: boolean;
}

export interface SpokenWord {
  readonly text: string;
  readonly atMs: number;
  readonly endMs: number;
}

export interface Said {
  readonly words: ReadonlyArray<SpokenWord>;
  readonly draft: ReadonlyArray<SpokenWord>;
}

export type Reason = 'Refused' | 'Busy' | 'Failed';

export interface VoicePlugin {
  checkPermissions(): Promise<{ readonly microphone: PermissionState }>;
  start(named: Named): Promise<void>;
  pause(): Promise<void>;
  resume(): Promise<void>;
  stop(): Promise<void>;
  status(named: Named): Promise<CaptureStatus>;
  read(sound: Sound): Promise<{ readonly data: string }>;
  remove(named: Named): Promise<void>;
  warm(): Promise<void>;
  hear(part: Part): Promise<Said>;
  close(): Promise<void>;
  addListener(
    event: 'preparing',
    listener: (now: { readonly percent: number }) => void,
  ): Promise<PluginListenerHandle>;
}

export const PLUGIN_NAME = 'KestackVoice';
