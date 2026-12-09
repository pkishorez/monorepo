import { Context } from 'effect';
import type { Effect, Stream } from 'effect';

export class Versions extends Context.Service<
  Versions,
  {
    readonly seen: Stream.Stream<Seen>;
    readonly reload: Effect.Effect<void>;
  }
>()('Device/service/Versions') {}

export interface Build {
  readonly commit: string | null;
  readonly at: string | null;
}

export type Update =
  | 'Unsupported'
  | 'Installing'
  | 'Ready'
  | 'UpdateReady'
  | 'Updating';

export interface Seen {
  readonly running: Build;
  readonly live: Build | null;
  readonly update: Update;
}
