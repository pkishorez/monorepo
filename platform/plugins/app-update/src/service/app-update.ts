import { Data, type Effect } from 'effect';

export type Channel = 'Store' | 'Testing' | 'Development';

export interface AppInfo {
  readonly version: string;
  readonly build: string;
  readonly channel: Channel;
  readonly plugins: Readonly<Record<string, string>>;
}

export type StoreCheck = Data.TaggedEnum<{
  UpToDate: {};
  UpdateAvailable: { readonly version: string };
  NotFromStore: {};
}>;
export const StoreCheck = Data.taggedEnum<StoreCheck>();

export class AppUpdateError extends Data.TaggedError('AppUpdateError')<{
  readonly why: string;
}> {}

export interface AppUpdateAvailable {
  readonly _tag: 'Available';
  readonly info: Effect.Effect<AppInfo, AppUpdateError>;
  readonly check: Effect.Effect<StoreCheck, AppUpdateError>;
  readonly openStore: Effect.Effect<void, AppUpdateError>;
}

export interface AppUpdateUnavailable {
  readonly _tag: 'Unavailable';
  readonly reason: 'Browser' | 'AppLacksPlugin';
}

export type AppUpdateService = AppUpdateAvailable | AppUpdateUnavailable;
