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
    file: string,
  ) => Effect.Effect<ReadonlyArray<Listed>, WorkbenchUnreadable>;
  readonly play: <R>(asked: PlayAsked<R>) => Effect.Effect<Played, never, R>;
}

export interface SetupListed {
  readonly id: string;
  readonly name: string;
}

export interface Listed extends Omit<Scenario, 'group'> {
  readonly setups: ReadonlyArray<SetupListed>;
  readonly isAlone: boolean;
}

export interface Played {
  readonly problem: string | null;
  readonly given: string | null;
}

export type Part =
  | { readonly _tag: 'Scenario'; readonly id: string }
  | { readonly _tag: 'Setup'; readonly id: string };

export interface PlayAsked<R> {
  readonly file: string;
  readonly part: Part;
  readonly given: string | null;
  readonly pictures: string;
  readonly log: string;
  readonly certificate: string | null;
  readonly answer: (
    call: ScenarioCall,
  ) => Effect.Effect<unknown, { readonly message: string }, R>;
}
