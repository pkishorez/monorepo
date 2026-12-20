import { Effect, Schema, Stream } from 'effect';
import { Actor, Command } from '@kestack/kabuki';
import { Updates } from '@kestack/web-platform/updates';

const Status = Schema.TaggedUnion({
  Idle: {},
  Checking: {},
  Downloading: {
    version: Schema.String,
    done: Schema.Number,
    total: Schema.Number,
  },
  Downloaded: { version: Schema.String },
  Failed: { why: Schema.String },
});

export type UpdateShown = typeof Status.Type;

const Version = Schema.Struct({
  id: Schema.String,
  builtAt: Schema.NullOr(Schema.String),
  downloadedAt: Schema.NullOr(Schema.String),
  files: Schema.Array(
    Schema.Struct({ path: Schema.String, bytes: Schema.Number }),
  ),
  bytes: Schema.Number,
});

const check = Command.make('check', {
  args: Schema.Struct({}),
  run: () =>
    Effect.flatMap(Updates, (updates) => updates.check).pipe(
      Effect.map((checked) => ({
        _tag: 'Answered' as const,
        note:
          checked._tag === 'Latest'
            ? 'This is the newest version.'
            : checked._tag === 'StoreUpdate'
              ? `Version ${checked.version} needs a newer app from the store.`
              : null,
      })),
      Effect.catch((error) =>
        Effect.succeed({ _tag: 'Answered' as const, note: error.why }),
      ),
    ),
});

const switchToNew = Command.make('switchToNew', {
  args: Schema.Struct({}),
  run: () =>
    Effect.flatMap(Updates, (updates) => updates.switchToNew).pipe(
      Effect.as({ _tag: 'Answered' as const, note: null }),
      Effect.catch((error) =>
        Effect.succeed({ _tag: 'Answered' as const, note: error.why }),
      ),
    ),
});

export const UpdatesPage = Actor.define('Updates', {
  requires: [Updates],
  model: {
    current: Schema.NullOr(Version),
    status: Status,
    note: Schema.NullOr(Schema.String),
  },
  message: {
    CurrentRead: { current: Version },
    StatusChanged: { status: Status },
    CheckPressed: Schema.Struct({}).annotate({
      title: 'Check for updates',
      description:
        'Ask now whether a newer version is out; one found starts downloading.',
    }),
    SwitchPressed: Schema.Struct({}).annotate({
      title: 'Switch to new version',
      description:
        'Switch to the downloaded version now: every page of the app reloads.',
    }),
    Answered: { note: Schema.NullOr(Schema.String) },
  },
});

export const UpdatesLive = UpdatesPage.build({
  init: () => ({
    model: { current: null, status: { _tag: 'Idle' }, note: null },
  }),
  workers: {
    current: {
      run: (self) =>
        Effect.flatMap(
          Effect.flatMap(Updates, (updates) => updates.current),
          (current) => self.send({ _tag: 'CurrentRead', current }),
        ),
    },
    status: {
      run: (self) =>
        Effect.flatMap(Updates, (updates) =>
          Stream.runForEach(updates.status, (status) =>
            self.send({ _tag: 'StatusChanged', status }),
          ),
        ),
    },
  },
  on: {
    CurrentRead: ({ current }) => ({ model: { current } }),
    StatusChanged: ({ status }) => ({ model: { status } }),
    CheckPressed: () => ({ model: { note: null }, command: check({}) }),
    SwitchPressed: () => ({ model: { note: null }, command: switchToNew({}) }),
    Answered: ({ note }) => ({ model: { note } }),
  },
});
