export interface NativeTap {
  readonly at: number;
  readonly intensity: number;
  readonly sharpness: number;
}

export interface HapticsPlugin {
  play(options: { taps: ReadonlyArray<NativeTap> }): Promise<void>;
}

export const PLUGIN_NAME = 'KestackHaptics';
