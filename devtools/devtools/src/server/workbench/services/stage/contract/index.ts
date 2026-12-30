import { Context, Data } from 'effect';
import type { Effect, Scope } from 'effect';
import type {
  ScenarioStep,
  WorktreeAt,
} from '../../../rpc/workbench/contract/index.js';
import type { SetupListed } from '../../player/contract/index.js';

export class SetupFailed extends Data.TaggedError('SetupFailed')<{
  readonly message: string;
  readonly shown: Shown;
}> {}

export class Stage extends Context.Service<Stage, StageCalls>()(
  'Workbench/server/Stage',
) {}

export type Pictures = (typeof ScenarioStep.Type)['pictures'];

export interface Shown {
  readonly folder: string;
  readonly pictures: Pictures;
}

export interface StageCalls {
  readonly play: (asked: StageAsked) => Effect.Effect<string | null>;
  readonly hold: (
    asked: SetupAsked,
  ) => Effect.Effect<Held, SetupFailed, Scope.Scope>;
  readonly cleanUpAfter: (
    play: Play,
  ) => Effect.Effect<void, never, Scope.Scope>;
}

export interface Play {
  readonly play: string;
  readonly keepOpen: boolean;
}

interface Code extends Play {
  readonly at: WorktreeAt;
  readonly path: string;
  readonly file: string;
  readonly since: number;
  readonly tree: string | null;
  readonly rebuild: boolean;
}

export interface StageAsked extends Code {
  readonly id: string;
  readonly scenario: string;
  readonly folder: string;
  readonly given: string | null;
  readonly began: (name: string) => Effect.Effect<void>;
  readonly ended: (step: {
    readonly problem: string | null;
    readonly pictures: Pictures;
  }) => Effect.Effect<void>;
}

export interface SetupAsked extends Code {
  readonly setups: ReadonlyArray<SetupListed>;
  readonly onlyFor: string | null;
}

export interface Held {
  readonly given: string | null;
  readonly shown: Shown;
}
