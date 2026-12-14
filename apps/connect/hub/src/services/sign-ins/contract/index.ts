import { Context } from 'effect';
import type { Effect } from 'effect';

export class SignIns extends Context.Service<
  SignIns,
  {
    readonly bearer: (account: string) => Effect.Effect<string | null>;
  }
>()('Device/service/SignIns') {}
