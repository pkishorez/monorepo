import { Context, Schema } from 'effect';
import type { Effect, Stream } from 'effect';

export class Storage extends Context.Service<
  Storage,
  {
    readonly kept: Stream.Stream<Kept>;
    readonly persist: Effect.Effect<void>;
    readonly clear: Effect.Effect<void, ClearFailed>;
  }
>()('Device/service/Storage') {}

export class ClearFailed extends Schema.TaggedError<ClearFailed>()(
  'ClearFailed',
  { why: Schema.String },
) {}

export type Persistence = 'kept' | 'evictable' | 'refused' | 'unknown';

export type KeptName = 'device' | 'doors' | 'listing';

export interface KeptDatabase {
  readonly name: KeptName;
  readonly account: string | null;
  readonly bytes: number;
}

export interface Kept {
  readonly estimate: number | null;
  readonly persistence: Persistence;
  readonly databases: ReadonlyArray<KeptDatabase>;
}
