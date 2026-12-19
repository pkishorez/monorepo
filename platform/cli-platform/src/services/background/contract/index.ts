import { Context, Data } from 'effect';
import type { Effect } from 'effect';

export class BackgroundFailed extends Data.TaggedError('BackgroundFailed')<{
  readonly message: string;
}> {}

export class Background extends Context.Service<Background, BackgroundShape>()(
  'CliPlatform/service/Background',
) {}

export interface BackgroundShape {
  readonly turnOn: (
    program: Program,
  ) => Effect.Effect<TurnedOn, BackgroundFailed>;
  readonly turnOff: Effect.Effect<void, BackgroundFailed>;
  readonly status: Effect.Effect<BackgroundStatus, BackgroundFailed>;
}

export interface Program {
  readonly file: string;
  readonly args?: ReadonlyArray<string>;
}

export type TurnedOn = 'started' | 'updated' | 'already-running';

export type BackgroundStatus = 'off' | 'running' | 'stopped';
