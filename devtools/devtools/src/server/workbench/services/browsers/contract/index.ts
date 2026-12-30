import { Context } from 'effect';
import type { Effect } from 'effect';
import type {
  Browser,
  BrowserKind,
  InstanceRefused,
  Log,
} from '../../../rpc/workbench/contract/index.js';
import type {
  PlaywrightFailed,
  OpenPage,
} from '../../playwright/contract/index.js';

export class Browsers extends Context.Service<Browsers, BrowsersCalls>()(
  'Workbench/server/Browsers',
) {}

export interface BrowsersCalls {
  readonly list: Effect.Effect<ReadonlyArray<HeldBrowser>>;
  readonly open: (asked: BrowserAsked) => Effect.Effect<HeldBrowser>;
  readonly close: (id: string) => Effect.Effect<void>;
  readonly closeAll: (folder: string) => Effect.Effect<void>;
  readonly reloadAll: (folder: string) => Effect.Effect<void>;
  readonly settle: (id: string) => Effect.Effect<void>;
  readonly log: (id: string) => Effect.Effect<Log, InstanceRefused>;
  readonly screenshot: (asked: {
    readonly id: string;
    readonly isPhone: boolean;
  }) => Effect.Effect<string, InstanceRefused | PlaywrightFailed>;
  readonly page: (id: string) => Effect.Effect<OpenPage, InstanceRefused>;
}

export interface BrowserAsked {
  readonly folder: string;
  readonly name: string;
  readonly kind: BrowserKind;
  readonly address: string;
  readonly port: number;
  readonly scenario: string | null;
}

export interface HeldBrowser extends Omit<
  Browser,
  'project' | 'worktree' | 'instance'
> {
  readonly folder: string;
}
