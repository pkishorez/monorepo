import type { Effect } from 'effect';
import type { BackgroundFailed, BackgroundStatus } from '../contract/index.ts';

export interface Service {
  readonly label: string;
  readonly command: ReadonlyArray<string>;
  readonly env: { readonly [name: string]: string };
  readonly folder: string;
  readonly log: string;
}

export interface Keeper {
  readonly turnOn: (service: Service) => Effect.Effect<void, BackgroundFailed>;
  readonly turnOff: (label: string) => Effect.Effect<void, BackgroundFailed>;
  readonly status: (
    label: string,
  ) => Effect.Effect<BackgroundStatus, BackgroundFailed>;
}
