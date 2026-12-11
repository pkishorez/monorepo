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
    readonly accuracy: number;
    readonly altitude: number | null;
    readonly speed: number | null;
    readonly heading: number | null;
  };
}

export interface PositionOptions {
  readonly enableHighAccuracy?: boolean;
  readonly timeout?: number;
  readonly maximumAge?: number;
}

export type WatchCallback = (
  position: Position | null,
  error?: unknown,
) => void;

export interface GeolocationPlugin {
  checkPermissions(): Promise<Permissions>;
  requestPermissions(): Promise<Permissions>;
  getCurrentPosition(options?: PositionOptions): Promise<Position>;
  watchPosition(
    options: PositionOptions,
    callback: WatchCallback,
  ): Promise<string>;
  clearWatch(options: { id: string }): Promise<void>;
}

export const PLUGIN_NAME = 'Geolocation';
