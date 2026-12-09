import type { Effect } from 'effect';
import type { Unavailable } from '@kestack/web-platform/capabilities';
import type { AuthSessionError } from './error.ts';

/** The system's sign-in sheet on each shell. */
export type SheetVia =
  | 'ASWebAuthenticationSession'
  | 'CustomTab'
  | 'SystemBrowser';

/** A sign-in sheet is here, and `open` shows it. */
export interface Sheet {
  readonly _tag: 'Sheet';
  readonly via: SheetVia;
  /**
   * Opens `url` in the sheet and succeeds with the URL it ends on, once a
   * page redirects to `<scheme>://...`. Fails with `Cancelled` when the
   * person closes it.
   */
  readonly open: (
    url: string,
    scheme: string,
  ) => Effect.Effect<string, AuthSessionError>;
}

/**
 * Why there is no sheet. `Browser`: a browser or PWA, which signs in by
 * leaving the page instead. `AppLacksPlugin`: an app built without the
 * native plugin, older than this capability.
 */
export type NoSheet = Unavailable<'Browser' | 'AppLacksPlugin'>;

/** What sign-in can do where the page runs. */
export type AuthSessionSupport = Sheet | NoSheet;
