import { Context } from 'effect';
import type { Effect, Stream } from 'effect';
import type { AccountData } from '../../../logic/shared/index.ts';

export class Account extends Context.Service<
  Account,
  {
    readonly state: Stream.Stream<AccountData | null>;
    readonly toggle: (choice: {
      readonly computer: string;
      readonly plugin: string;
      readonly enabled: boolean;
    }) => Effect.Effect<void>;
  }
>()('Device/capability/Account') {}
