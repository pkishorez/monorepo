export type ImpactStyle = 'LIGHT' | 'MEDIUM' | 'HEAVY';

export interface HapticsPlugin {
  impact(options: { style: ImpactStyle }): Promise<void>;
}

export const PLUGIN_NAME = 'Haptics';
