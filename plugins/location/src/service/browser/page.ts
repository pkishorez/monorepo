import { WebPlugin } from '@capacitor/core';
import type {
  GeolocationPlugin,
  Permissions,
  Position,
  PositionOptions,
  WatchCallback,
} from '../../contract/index.ts';

/**
 * The Geolocation plugin in a browser and the desktop app: the browser's
 * Geolocation API, and its Permissions API to read the person's answer
 * without asking. A browser asks only when a position is first read, so
 * `requestPermissions` reads one and drops it.
 */

const copy = (position: GeolocationPosition): Position => ({
  timestamp: position.timestamp,
  coords: {
    latitude: position.coords.latitude,
    longitude: position.coords.longitude,
    accuracy: position.coords.accuracy,
    altitude: position.coords.altitude,
    speed: position.coords.speed,
    heading: position.coords.heading,
  },
});

/** Whether the browser can read a position at all: an https page with the API. */
export const canLocate = (): boolean =>
  typeof navigator !== 'undefined' && navigator.geolocation !== undefined;

export class GeolocationWeb extends WebPlugin implements GeolocationPlugin {
  private readonly watches = new Map<string, number>();

  async checkPermissions(): Promise<Permissions> {
    const status = await navigator.permissions
      ?.query({ name: 'geolocation' })
      .catch(() => undefined);
    return { location: status?.state ?? 'prompt' };
  }

  async requestPermissions(): Promise<Permissions> {
    await this.getCurrentPosition({ maximumAge: Infinity }).catch(
      () => undefined,
    );
    return this.checkPermissions();
  }

  getCurrentPosition(options: PositionOptions = {}): Promise<Position> {
    return new Promise((resolve, reject) =>
      navigator.geolocation.getCurrentPosition(
        (position) => resolve(copy(position)),
        reject,
        options,
      ),
    );
  }

  async watchPosition(
    options: PositionOptions,
    callback: WatchCallback,
  ): Promise<string> {
    const watch = navigator.geolocation.watchPosition(
      (position) => callback(copy(position)),
      (error) => callback(null, error),
      options,
    );
    const id = String(watch);
    this.watches.set(id, watch);
    return id;
  }

  async clearWatch({ id }: { id: string }): Promise<void> {
    const watch = this.watches.get(id);
    if (watch !== undefined) navigator.geolocation.clearWatch(watch);
    this.watches.delete(id);
  }
}
