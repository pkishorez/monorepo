import { Context } from 'effect';
import type { Effect, Stream } from 'effect';
import type { Saved } from '../../../logic/shared/index.ts';

export class Account extends Context.Service<
  Account,
  {
    readonly saved: Stream.Stream<Saved>;
    readonly retry: Effect.Effect<void>;
    readonly clear: Effect.Effect<void>;
  }
>()('Device/capability/Account') {}
