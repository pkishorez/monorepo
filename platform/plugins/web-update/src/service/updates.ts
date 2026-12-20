import { Data, type Effect, type Stream } from 'effect';

export interface VersionFile {
  readonly path: string;
  readonly bytes: number;
}

export interface Version {
  readonly id: string;
  readonly builtAt: string | null;
  readonly downloadedAt: string | null;
  readonly files: ReadonlyArray<VersionFile>;
  readonly bytes: number;
}

export type Checked = Data.TaggedEnum<{
  Latest: {};
  Downloading: { readonly version: string };
  Downloaded: { readonly version: string };
  NeedsNewerApp: { readonly version: string };
}>;
export const Checked = Data.taggedEnum<Checked>();

export type UpdateStatus = Data.TaggedEnum<{
  Idle: {};
  Checking: {};
  Downloading: {
    readonly version: string;
    readonly done: number;
    readonly total: number;
  };
  Downloaded: { readonly version: string };
  NeedsNewerApp: { readonly version: string };
  Failed: { readonly why: string };
}>;
export const UpdateStatus = Data.taggedEnum<UpdateStatus>();

export class UpdateError extends Data.TaggedError('UpdateError')<{
  readonly why: string;
}> {}

export interface WebUpdateAvailable {
  readonly _tag: 'Available';
  readonly current: Effect.Effect<Version>;
  readonly check: Effect.Effect<Checked, UpdateError>;
  readonly switchToNew: Effect.Effect<void, UpdateError>;
  readonly status: Stream.Stream<UpdateStatus>;
}

export interface WebUpdateUnavailable {
  readonly _tag: 'Unavailable';
  readonly reason: 'AppLacksPlugin';
}

export type WebUpdateService = WebUpdateAvailable | WebUpdateUnavailable;
