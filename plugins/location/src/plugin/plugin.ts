/**
 * The raw plugin, in the shape of Capacitor's own Geolocation plugin
 * (`@capacitor/geolocation`), whose iOS and Android code is the native
 * version: the app adds that package and `cap sync` builds it in. The web
 * version here answers the same contract with the browser's Geolocation
 * and Permissions APIs; the desktop app runs it too. App code never sees
 * it; the service wraps it.
 */

/** Capacitor's permission states: `prompt-with-rationale` is Android's second ask. */
export type PermissionState =
  | 'prompt'
  | 'prompt-with-rationale'
  | 'granted'
  | 'denied';

export interface Permissions {
  readonly location: PermissionState;
}

export interface Position {
  readonly timestamp: number;
  readonly coords: {
    readonly latitude: number;
    readonly longitude: number;
    /** Metres, at 95% confidence. */
    readonly accuracy: number;
    readonly altitude: number | null;
    readonly speed: number | null;
    readonly heading: number | null;
  };
}

export interface PositionOptions {
  readonly enableHighAccuracy?: boolean;
  /** Milliseconds to wait for a fix. */
  readonly timeout?: number;
  /** Milliseconds a cached fix may be old. */
  readonly maximumAge?: number;
}

export type WatchCallback = (
  position: Position | null,
  error?: unknown,
) => void;

/** The plugin's methods, as `registerPlugin('Geolocation')` returns them. */
export interface GeolocationPlugin {
  checkPermissions(): Promise<Permissions>;
  requestPermissions(): Promise<Permissions>;
  getCurrentPosition(options?: PositionOptions): Promise<Position>;
  /** Resolves with the watch's id, for `clearWatch`. */
  watchPosition(
    options: PositionOptions,
    callback: WatchCallback,
  ): Promise<string>;
  clearWatch(options: { id: string }): Promise<void>;
}

/** The Capacitor plugin name: `@capacitor/geolocation`'s, so its native code answers. */
export const PLUGIN_NAME = 'Geolocation';

/** Why a call failed, from a web `GeolocationPositionError` or a native rejection. */
export type Reason = 'Denied' | 'NoFix' | 'Timeout' | 'ServicesOff' | 'Failed';

/** The reason carried by any failure, web or native. */
export const reasonOf = (error: unknown): Reason => {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? (error as { code: unknown }).code
      : undefined;
  const message = (
    error instanceof Error
      ? error.message
      : typeof error === 'object' && error !== null && 'message' in error
        ? String((error as { message: unknown }).message)
        : String(error)
  ).toLowerCase();
  if (code === 1 || message.includes('denied')) return 'Denied';
  if (code === 2) return 'NoFix';
  if (code === 3 || message.includes('timeout')) return 'Timeout';
  if (message.includes('not enabled') || message.includes('services'))
    return 'ServicesOff';
  return 'Failed';
};
