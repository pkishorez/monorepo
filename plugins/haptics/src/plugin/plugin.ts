/**
 * The raw plugin, in the shape of Capacitor's own Haptics plugin
 * (`@capacitor/haptics`), whose iOS and Android code is the native
 * version: the app adds that package and `cap sync` builds it in. The web
 * version here answers the same contract with the Vibration API. App code
 * never sees it; the service wraps it.
 */

export type ImpactStyle = 'LIGHT' | 'MEDIUM' | 'HEAVY';

export type NotificationType = 'SUCCESS' | 'WARNING' | 'ERROR';

/** The plugin's methods, as `registerPlugin('Haptics')` returns them. */
export interface HapticsPlugin {
  impact(options: { style: ImpactStyle }): Promise<void>;
  notification(options: { type: NotificationType }): Promise<void>;
  vibrate(options: { duration: number }): Promise<void>;
  selectionStart(): Promise<void>;
  selectionChanged(): Promise<void>;
  selectionEnd(): Promise<void>;
}

/** The Capacitor plugin name: `@capacitor/haptics`'s, so its native code answers. */
export const PLUGIN_NAME = 'Haptics';
