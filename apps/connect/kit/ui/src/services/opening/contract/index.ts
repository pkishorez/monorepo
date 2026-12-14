import { Context, Data } from 'effect';
import type { Effect } from 'effect';
import type { TidyPlan } from '@kestack/connect-host-contract';

export class NotCleared extends Data.TaggedError('NotCleared')<{
  readonly why: string;
}> {}

export class Opening extends Context.Service<Opening, OpeningService>()(
  'Accounts/service/Opening',
) {}

export interface OpeningService {
  readonly lastAccount: Effect.Effect<string | null>;
  readonly remember: (account: string) => Effect.Effect<void>;
  readonly clear: Effect.Effect<void, NotCleared>;
  readonly reload: Effect.Effect<void>;
  readonly tidy: (plan: TidyPlan) => Effect.Effect<void, unknown>;
}
