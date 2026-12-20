import { Context, Data, type Effect, type Stream } from 'effect';

/** A file of a version, at its path in the app, and its size. */
export interface VersionFile {
  readonly path: string;
  readonly bytes: number;
}

/**
 * A version of the app: its id, when it was built and downloaded, each of
 * its files, and their size together.
 *
 * `builtAt` and `downloadedAt` are ISO 8601, and `null` when not known, as
 * in development or while a version downloads.
 */
export interface Version {
  readonly id: string;
  readonly builtAt: string | null;
  readonly downloadedAt: string | null;
  readonly files: ReadonlyArray<VersionFile>;
  readonly bytes: number;
}

/**
 * What `check` found.
 *
 * - `Latest`: the app runs the newest version.
 * - `Downloading`: a newer version is downloading; `status` shows how far.
 * - `Downloaded`: a newer version is ready; `switchToNew` switches to it.
 * - `StoreUpdate`: the store has a newer native app; the website waits.
 * - `NeedsNewerApp`: a newer website needs plugins this app lacks.
 */
export type Checked = Data.TaggedEnum<{
  Latest: {};
  Downloading: { readonly version: string };
  Downloaded: { readonly version: string };
  StoreUpdate: { readonly version: string };
  NeedsNewerApp: { readonly version: string };
}>;
export const Checked = Data.taggedEnum<Checked>();

/**
 * What is happening with updates now, for a screen to show.
 *
 * - `Idle`: nothing; the app runs the newest version it knows of.
 * - `Checking`: `check` is asking for a newer version.
 * - `Downloading`: a newer version is saving its files, `done` of `total`.
 * - `Downloaded`: a newer version is ready to switch to.
 * - `Failed`: the newer version stopped downloading; the next check goes on.
 * - `StoreUpdate`, `NeedsNewerApp`: what the last check held back.
 */
export type UpdateStatus = Data.TaggedEnum<{
  Idle: {};
  Checking: {};
  Downloading: {
    readonly version: string;
    readonly done: number;
    readonly total: number;
  };
  Downloaded: { readonly version: string };
  Failed: { readonly why: string };
  StoreUpdate: { readonly version: string };
  NeedsNewerApp: { readonly version: string };
}>;
export const UpdateStatus = Data.taggedEnum<UpdateStatus>();

/** Why `check` or `switchToNew` could not do what it was asked. */
export class UpdateError extends Data.TaggedError('UpdateError')<{
  readonly why: string;
}> {}

/**
 * The app's updates, the same on every platform.
 *
 * A newer version downloads by itself; the app switches to it with
 * `switchToNew`, or on its next start. Inside a native app, given
 * `AppUpdate`, `check` asks the store first, and downloads a newer website
 * only when the app's plugins fit it.
 */
export class Updates extends Context.Service<
  Updates,
  {
    /** The version running now: its files and their sizes. */
    readonly current: Effect.Effect<Version>;
    /** Checks for a newer version now; one found starts downloading. */
    readonly check: Effect.Effect<Checked, UpdateError>;
    /** Switches to the downloaded version now: every page of the app reloads. */
    readonly switchToNew: Effect.Effect<void, UpdateError>;
    /** What is happening, from any page, at any time: the current one first. */
    readonly status: Stream.Stream<UpdateStatus>;
  }
>()('@kestack/web-platform/Updates') {}
