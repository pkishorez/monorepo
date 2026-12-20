import { Context, Data, type Effect } from 'effect';

/**
 * Where the running app came from.
 *
 * - `Store`: the App Store, Google Play, or a packaged desktop app.
 * - `Testing`: TestFlight or another test track.
 * - `Development`: built on this computer, or installed by hand.
 */
export type Channel = 'Store' | 'Testing' | 'Development';

/**
 * The native app this page runs in: its version and build in the store,
 * where it came from, and the version of each plugin it was built with.
 */
export interface AppInfo {
  readonly version: string;
  readonly build: string;
  readonly channel: Channel;
  readonly plugins: Readonly<Record<string, string>>;
}

/**
 * What the store says about the running app.
 *
 * - `UpToDate`: the store has nothing newer.
 * - `UpdateAvailable`: the store has `version`; `openStore` goes there.
 * - `NotFromStore`: the app did not come from a store, so it has none to ask.
 */
export type StoreCheck = Data.TaggedEnum<{
  UpToDate: {};
  UpdateAvailable: { readonly version: string };
  NotFromStore: {};
}>;
export const StoreCheck = Data.taggedEnum<StoreCheck>();

/** Why the app or its store could not answer. */
export class AppUpdateError extends Data.TaggedError('AppUpdateError')<{
  readonly why: string;
}> {}

/** The native app around the page, and its store, where there is one. */
export interface AppUpdateAvailable {
  readonly _tag: 'Available';
  readonly info: Effect.Effect<AppInfo, AppUpdateError>;
  readonly check: Effect.Effect<StoreCheck, AppUpdateError>;
  readonly openStore: Effect.Effect<void, AppUpdateError>;
}

/** No app to ask: a browser, or an app built without the plugin. */
export interface AppUpdateUnavailable {
  readonly _tag: 'Unavailable';
  readonly reason: 'Browser' | 'AppLacksPlugin';
}

/**
 * The native app around the page, and its store.
 *
 * `@kestack/plugin-app-update` gives the Layer. Its methods are there only
 * when it is `Available`.
 */
export class AppUpdate extends Context.Service<
  AppUpdate,
  AppUpdateAvailable | AppUpdateUnavailable
>()('@kestack/web-platform/AppUpdate') {}

const partsOf = (version: string): readonly [number, number] | null => {
  const match = /^(\d+)\.(\d+)\./.exec(version);
  return match === null ? null : [Number(match[1]), Number(match[2])];
};

/**
 * Whether an app built with `carried` plugins can run a website that needs `needed`.
 *
 * Each plugin both name has the same major version, and the app's minor is
 * at least the website's. A plugin the app lacks is left out: on that app
 * it is only unavailable.
 */
export const pluginsFit = (
  carried: Readonly<Record<string, string>>,
  needed: Readonly<Record<string, string>>,
): boolean =>
  Object.entries(needed).every(([name, version]) => {
    const has = carried[name];
    if (has === undefined) return true;
    const app = partsOf(has);
    const site = partsOf(version);
    if (app === null || site === null) return has === version;
    return app[0] === site[0] && app[1] >= site[1];
  });
