import { Context } from 'effect';
import type { Effect } from 'effect';
import type { Play } from '../../builds/contract/index.js';
import type {
  App,
  Asked,
  Browser,
  BrowserAsked,
  Instance,
  InstanceAt,
  InstanceRefused,
  Log,
  StartAsked,
  StopAsked,
  WorkbenchUnreadable,
  WorktreeAt,
} from '../../../rpc/workbench/contract/index.js';

export class Instances extends Context.Service<Instances, InstancesCalls>()(
  'Workbench/server/Instances',
) {}

type Changed<A> = Effect.Effect<A, InstanceRefused | WorkbenchUnreadable>;

export interface InstancesCalls {
  readonly apps: (
    asked: WorktreeAt,
  ) => Effect.Effect<ReadonlyArray<App>, WorkbenchUnreadable>;
  readonly list: Effect.Effect<ReadonlyArray<Instance>>;
  readonly asked: (
    at: WorktreeAt,
    what: string,
    way?: string,
  ) => Changed<Asked>;
  readonly named: (at: WorktreeAt, what: string) => Changed<InstanceAt>;
  readonly start: (
    asked: StartAsked & { readonly playedBy?: PlayedBy },
  ) => Changed<ReadonlyArray<Instance>>;
  readonly stop: (
    asked: StopAsked & { readonly holder?: string },
  ) => Changed<ReadonlyArray<Instance>>;
  readonly remove: (asked: InstanceAt) => Changed<ReadonlyArray<string>>;
  readonly letGo: (asked: LetGoAsked) => Effect.Effect<void>;
  readonly browsers: Effect.Effect<ReadonlyArray<Browser>>;
  readonly openBrowser: (
    asked: BrowserAsked & { readonly scenario?: string },
  ) => Effect.Effect<Browser, InstanceRefused>;
  readonly closeBrowser: (id: string) => Effect.Effect<void, InstanceRefused>;
  readonly settle: (asked: InstanceAt) => Effect.Effect<void>;
  readonly answers: (asked: InstanceAt) => Effect.Effect<boolean>;
  readonly data: (asked: InstanceAt) => Changed<string>;
  readonly printed: (
    asked: InstanceAt,
    pattern: string,
  ) => Effect.Effect<string, InstanceRefused>;
  readonly log: (asked: InstanceAt) => Effect.Effect<Log, InstanceRefused>;
}

export interface PlayedBy extends Play {
  readonly play: string;
  readonly part: string;
}

export interface LetGoAsked {
  readonly holder: string;
  readonly keepOpen: boolean;
}
