import { Schema, type Effect, type Stream } from 'effect';
import type { Unavailable } from '@kestack/web-platform/plugins';
import type { NotificationError } from './error.ts';

export interface Note {
  readonly title: string;
  readonly body: string;
  readonly deepLink?: string;
  readonly data?: string;
}

export const Pending = Schema.Struct({
  id: Schema.Number,
  title: Schema.String,
  body: Schema.String,
  at: Schema.NullOr(Schema.Number),
});
export type Pending = typeof Pending.Type;

export interface Ready {
  readonly _tag: 'Ready';
  readonly show: (note: Note) => Effect.Effect<void, NotificationError>;
  readonly schedule: (
    note: Note,
    at: Date,
  ) => Effect.Effect<number, NotificationError>;
  readonly pending: Effect.Effect<ReadonlyArray<Pending>>;
  readonly cancel: (id: number) => Effect.Effect<void>;
  readonly tapped: Stream.Stream<string>;
}

export interface ShowOnly {
  readonly _tag: 'ShowOnly';
  readonly via: 'Browser' | 'DesktopApp';
  readonly show: (note: Note) => Effect.Effect<void, NotificationError>;
  readonly tapped: Stream.Stream<string>;
}

export interface NeedsPermission {
  readonly _tag: 'NeedsPermission';
  readonly request: Effect.Effect<NotificationsSupport>;
}

export interface Denied {
  readonly _tag: 'Denied';
}

export type NoNotifications = Unavailable<
  'InstallFirst' | 'BrowserLacksNotifications' | 'AppLacksPlugin'
>;

export type NotificationsSupport =
  | Ready
  | ShowOnly
  | NeedsPermission
  | Denied
  | NoNotifications;
