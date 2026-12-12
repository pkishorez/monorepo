import { Schema, type Effect } from 'effect';
import type { Unavailable } from '@kestack/web-platform/plugins';
import type { InstallRequest } from '../contract/index.ts';
import type { LocalPagesError } from './error.ts';

export const Installed = Schema.Struct({
  name: Schema.String,
  version: Schema.String,
  installedAt: Schema.Number,
  fresh: Schema.Boolean,
});
export type Installed = typeof Installed.Type;

export const LocalPage = Schema.Struct({
  name: Schema.String,
  version: Schema.String,
  installedAt: Schema.Number,
  url: Schema.String,
});
export type LocalPage = typeof LocalPage.Type;

export interface Local {
  readonly _tag: 'Local';
  readonly via: 'WKURLSchemeHandler' | 'WebViewClient';
  readonly install: (
    request: InstallRequest,
  ) => Effect.Effect<Installed, LocalPagesError>;
  readonly list: Effect.Effect<ReadonlyArray<LocalPage>, LocalPagesError>;
  readonly remove: (name: string) => Effect.Effect<void, LocalPagesError>;
  readonly urlFor: (name: string) => Effect.Effect<string, LocalPagesError>;
  readonly useHub: (name: string) => Effect.Effect<void, LocalPagesError>;
  readonly resetHub: Effect.Effect<void, LocalPagesError>;
  readonly shown: Effect.Effect<void>;
}

export type NoLocalPages = Unavailable<
  | 'Browser'
  | 'DesktopApp'
  | 'AppLacksPlugin'
  | 'AppLacksSchemeHandler'
  | 'AppBoundDomains'
>;

export type LocalPagesSupport = Local | NoLocalPages;
