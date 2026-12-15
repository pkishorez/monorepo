import { Context } from 'effect';
import type { Effect, Stream } from 'effect';

export class Toasts extends Context.Service<
  Toasts,
  {
    readonly show: (text: string) => Effect.Effect<void>;
  }
>()('@kestack/auth-toolkit/pages/Toasts') {}

export class Reloads extends Context.Service<
  Reloads,
  {
    readonly asked: Stream.Stream<number>;
    readonly landed: (asked: number) => Effect.Effect<void>;
    readonly seen: (accounts: string) => Effect.Effect<void>;
  }
>()('@kestack/auth-toolkit/pages/Reloads') {}
