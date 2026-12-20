import { Effect, Schema, Stream } from 'effect';
import { Actor, Command } from '@kestack/kabuki';
import { AppUpdate } from '@kestack/web-platform/app-update';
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
  StoreUpdate: { version: Schema.String },
  NeedsNewerApp: { version: Schema.String },
});

const App = Schema.Struct({
  version: Schema.String,
  build: Schema.String,
  channel: Schema.Literals(['Store', 'Testing', 'Development']),
});

export type AppShown = typeof App.Type;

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
        note: checked._tag === 'Latest' ? 'This is the newest version.' : null,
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

const openStore = Command.make('openStore', {
  args: Schema.Struct({}),
  run: () =>
    Effect.flatMap(AppUpdate, (app) => app.openStore).pipe(
      Effect.as({ _tag: 'Answered' as const, note: null }),
      Effect.catch((error) =>
        Effect.succeed({ _tag: 'Answered' as const, note: error.why }),
      ),
    ),
});

export const UpdatesPage = Actor.define('Updates', {
  requires: [Updates, AppUpdate],
  model: {
    current: Schema.NullOr(Version),
    app: Schema.NullOr(App),
    status: Status,
    note: Schema.NullOr(Schema.String),
  },
  message: {
    CurrentRead: { current: Version },
    AppRead: { app: App },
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
    StorePressed: Schema.Struct({}).annotate({
      title: 'Open store',
      description: 'Open the app’s page in its store, to update the app.',
    }),
    Answered: { note: Schema.NullOr(Schema.String) },
  },
});

export const UpdatesLive = UpdatesPage.build({
  init: () => ({
    model: { current: null, app: null, status: { _tag: 'Idle' }, note: null },
  }),
  workers: {
    current: {
      run: (self) =>
        Effect.flatMap(
          Effect.flatMap(Updates, (updates) => updates.current),
          (current) => self.send({ _tag: 'CurrentRead', current }),
        ),
    },
    app: {
      run: (self) =>
        Effect.flatMap(AppUpdate, (app) =>
          app.available
            ? app.info.pipe(
                Effect.flatMap(({ version, build, channel }) =>
                  self.send({
                    _tag: 'AppRead',
                    app: { version, build, channel },
                  }),
                ),
                Effect.ignore,
              )
            : Effect.void,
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
    AppRead: ({ app }) => ({ model: { app } }),
    StatusChanged: ({ status }) => ({ model: { status } }),
    CheckPressed: () => ({ model: { note: null }, command: check({}) }),
    SwitchPressed: () => ({ model: { note: null }, command: switchToNew({}) }),
    StorePressed: () => ({ model: { note: null }, command: openStore({}) }),
    Answered: ({ note }) => ({ model: { note } }),
  },
});
