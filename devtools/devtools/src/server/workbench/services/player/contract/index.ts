import { Context } from 'effect';
import type { Effect } from 'effect';
import type { ScenarioCall } from '@kestack/workbench/scenario';
import type {
  Scenario,
  WorkbenchUnreadable,
} from '../../../rpc/workbench/contract/index.js';

export class Player extends Context.Service<Player, PlayerCalls>()(
  'Workbench/server/Player',
) {}

export interface PlayerCalls {
  readonly list: (
    folder: string,
  ) => Effect.Effect<
    ReadonlyArray<Pick<Scenario, 'id' | 'name'>>,
    WorkbenchUnreadable
  >;
  readonly play: <R>(
    asked: PlayAsked<R>,
  ) => Effect.Effect<string | null, never, R>;
}

export interface PlayAsked<R> {
  readonly file: string;
  readonly folder: string;
  readonly pictures: string;
  readonly log: string;
  readonly certificate: string | null;
  readonly answer: (
    call: ScenarioCall,
  ) => Effect.Effect<unknown, { readonly message: string }, R>;
}
