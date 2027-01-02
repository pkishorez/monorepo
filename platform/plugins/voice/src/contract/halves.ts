import type { Part, Said, Sound, VoicePlugin } from './plugin.ts';

export interface Capture extends Pick<
  VoicePlugin,
  'start' | 'pause' | 'resume' | 'stop' | 'status' | 'remove'
> {
  readonly isAllowed: () => Promise<boolean>;
  readonly read: (sound: Sound) => Promise<Int16Array<ArrayBuffer>>;
}

export interface Engine {
  readonly preparing: () => number | null;
  readonly warm: () => Promise<void>;
  readonly hear: (part: Part) => Promise<Said>;
  readonly close: () => void;
}
