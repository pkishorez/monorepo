/**
 * The raw plugin, in the shape of Capacitor's own Share plugin
 * (`@capacitor/share`), whose iOS and Android code is the native version:
 * the app adds that package and `cap sync` builds it in. The web version
 * here answers the same contract with the Web Share API, and the desktop
 * version with macOS's share menu. App code never sees it; the service
 * wraps it.
 */

export interface ShareOptions {
  readonly title?: string;
  readonly text?: string;
  readonly url?: string;
  /** The share sheet's own title, on Android. */
  readonly dialogTitle?: string;
}

/** The plugin's methods, as `registerPlugin('Share')` returns them. */
export interface SharePlugin {
  canShare(): Promise<{ value: boolean }>;
  share(options: ShareOptions): Promise<{ activityType?: string }>;
}

/** The Capacitor plugin name: `@capacitor/share`'s, so its native code answers. */
export const PLUGIN_NAME = 'Share';
