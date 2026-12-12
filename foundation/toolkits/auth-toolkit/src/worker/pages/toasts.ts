import { Context } from 'effect';
import type { Effect } from 'effect';

export class Toasts extends Context.Service<
  Toasts,
  {
    readonly show: (text: string) => Effect.Effect<void>;
  }
>()('@kestack/auth-toolkit/pages/Toasts') {}
