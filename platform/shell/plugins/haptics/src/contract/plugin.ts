export type ImpactStyle = 'LIGHT' | 'MEDIUM' | 'HEAVY';

export type NotificationType = 'SUCCESS' | 'WARNING' | 'ERROR';

export interface HapticsPlugin {
  impact(options: { style: ImpactStyle }): Promise<void>;
  notification(options: { type: NotificationType }): Promise<void>;
  vibrate(options: { duration: number }): Promise<void>;
  selectionStart(): Promise<void>;
  selectionChanged(): Promise<void>;
  selectionEnd(): Promise<void>;
}

export const PLUGIN_NAME = 'Haptics';
