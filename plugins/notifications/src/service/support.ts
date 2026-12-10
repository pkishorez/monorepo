import { Schema, type Effect, type Stream } from 'effect';
import type { Unavailable } from '@kestack/web-platform/plugins';
import type { NotificationError } from './error.ts';

/** What a notification says. */
export interface Note {
  readonly title: string;
  readonly body: string;
  /** Given back by `tapped` when the person taps the notification. */
  readonly data?: string;
}

/** A notification waiting for its time: plain data, so a page can keep it in its Model. */
export const Pending = Schema.Struct({
  id: Schema.Number,
  title: Schema.String,
  body: Schema.String,
  /** When it shows, in milliseconds since the epoch, when the system says. */
  at: Schema.NullOr(Schema.Number),
});
export type Pending = typeof Pending.Type;

/** The system's notifications, which show even when the app is closed: now, or at a time. */
export interface Ready {
  readonly _tag: 'Ready';
  readonly show: (note: Note) => Effect.Effect<void, NotificationError>;
  /** Shows it at `at`, whether or not the app is open then; succeeds with its id. */
  readonly schedule: (
    note: Note,
    at: Date,
  ) => Effect.Effect<number, NotificationError>;
  readonly pending: Effect.Effect<ReadonlyArray<Pending>>;
  readonly cancel: (id: number) => Effect.Effect<void>;
  /** The `data` of each notification the person taps, including the one that opened the app. */
  readonly tapped: Stream.Stream<string>;
}

/** A notification now, from the page: a browser or the desktop app. Nothing for later. */
export interface ShowOnly {
  readonly _tag: 'ShowOnly';
  readonly via: 'Browser' | 'DesktopApp';
  readonly show: (note: Note) => Effect.Effect<void, NotificationError>;
}

/** Not asked yet: `request` asks, and answers with what is possible then. */
export interface NeedsPermission {
  readonly _tag: 'NeedsPermission';
  readonly request: Effect.Effect<NotificationsSupport>;
}

/** The person said no. Only they can change it, in the browser's or the system's settings. */
export interface Denied {
  readonly _tag: 'Denied';
}

/**
 * Why there are no notifications. `InstallFirst`: Safari on iOS, which
 * lets only a PWA on the home screen notify. `BrowserLacksNotifications`:
 * a browser without the API. `AppLacksPlugin`: an app built without
 * `@capacitor/local-notifications`.
 */
export type NoNotifications = Unavailable<
  'InstallFirst' | 'BrowserLacksNotifications' | 'AppLacksPlugin'
>;

/** What notifications can do where the page runs. */
export type NotificationsSupport =
  | Ready
  | ShowOnly
  | NeedsPermission
  | Denied
  | NoNotifications;
