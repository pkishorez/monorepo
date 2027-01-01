import { Context } from 'effect';
import type { Effect } from 'effect';

export class Wifi extends Context.Service<Wifi, WifiCalls>()(
  'Workbench/server/Wifi',
) {}

export interface WifiCalls {
  readonly address: Effect.Effect<string | null>;
}
