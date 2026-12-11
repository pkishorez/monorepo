import type { Effect } from 'effect';
import type { Unavailable } from '@kestack/web-platform/plugins';
import type { AuthSessionError } from './error.ts';

export type SheetVia =
  | 'ASWebAuthenticationSession'
  | 'CustomTab'
  | 'SystemBrowser';

export interface Sheet {
  readonly _tag: 'Sheet';
  readonly via: SheetVia;
  readonly open: (
    url: string,
    scheme: string,
  ) => Effect.Effect<string, AuthSessionError>;
}

export type NoSheet = Unavailable<'Browser' | 'AppLacksPlugin'>;

export type AuthSessionSupport = Sheet | NoSheet;
