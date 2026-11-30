import { Context } from 'effect';
import type { Effect, Stream } from 'effect';
import type {
  AccountData,
  InstanceChange,
} from '../../../logic/shared/index.ts';

export class Account extends Context.Service<
  Account,
  {
    readonly state: Stream.Stream<AccountData | null>;
    readonly change: (asked: {
      readonly computer: string;
      readonly change: InstanceChange;
    }) => Effect.Effect<void>;
  }
>()('Device/capability/Account') {}
