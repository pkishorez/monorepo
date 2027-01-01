import { Context, Data } from 'effect';
import type { Effect } from 'effect';

export class WifiFailed extends Data.TaggedError('WifiFailed')<{
  readonly message: string;
}> {}

export class Wifi extends Context.Service<Wifi, WifiCalls>()(
  'Workbench/server/Wifi',
) {}

export interface WifiCalls {
  readonly address: Effect.Effect<string, WifiFailed>;
}
