export interface Tap {
  readonly at: number;
  readonly intensity: number;
  readonly sharpness: number;
}

export interface HapticsPlugin {
  play(options: { taps: ReadonlyArray<Tap> }): Promise<void>;
}

export const PLUGIN_NAME = 'KestackHaptics';
