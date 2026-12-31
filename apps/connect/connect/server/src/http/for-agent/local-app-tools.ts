import { Effect, Layer, Option, Schema, Stream } from 'effect';
import { McpServer, Tool, Toolkit } from 'effect/ai';
import { HttpServerRequest } from 'effect/http';
import { AppAbout } from '@kestack/connect-contracts/connect';
import type { LiveInstance } from '@kestack/kabuki/types';
import { appsHere } from '../../actor-server/index.ts';
import type { AppsSeenHere, Server } from '../../actor-server/index.ts';
import { Folders } from '../../services/folders/contract/index.ts';
import { LocalApps } from '../../services/local-apps/contract/index.ts';
import { askingChat } from './asking-chat.ts';
import { NO } from './no.ts';

type RunningServer = LiveInstance<typeof Server>;

type AppSeenHere = AppsSeenHere['apps'][number];

const LONGEST_BUILD = '6 minutes';

class NotDone extends Schema.TaggedError<NotDone>()('NotDone', {
  message: Schema.String,
}) {}

const Folder = Schema.String.annotate({
  description: 'The whole path of its folder, as `local_apps` lists it.',
});

const LocalAppNow = Schema.Struct({
  folder: Schema.String,
  app: Schema.NullOr(Schema.String),
  state: Schema.String,
  problem: Schema.NullOr(Schema.String),
});

type LocalAppNow = typeof LocalAppNow.Type;

const NewApp = Schema.Struct({
  id: AppAbout.fields.id.annotate({
    description: 'A short word, such as habits. It can never change.',
  }),
  name: Schema.String.annotate({ description: 'What the User calls it.' }),
  icon: Schema.Literals(['activity', 'check', 'library', 'notebook', 'sprout']),
  description: Schema.String.annotate({
    description: 'A few words on what it is for.',
  }),
});

const LocalAppTools = Toolkit.make(
  Tool.make('local_apps', {
    description:
      'The Local Apps of this computer: Apps that run from code in a folder here. Says where each is, how it is, and what is wrong. The tools of one that runs begin with its `app`.',
    success: Schema.Struct({ localApps: Schema.Array(LocalAppNow) }),
    failure: NotDone,
  }).annotate(Tool.Readonly, true),
  Tool.make('add_app', {
    description:
      'Add a Local App: say `new` to make one, or `folder` for code that is already here. The User is shown it and says yes first, so do not ask them yourself. A new one is a small App that works. Once it runs, change its code in the folder this gives back, by the README.md there.',
    parameters: Schema.Struct({
      new: Schema.optionalKey(NewApp),
      folder: Schema.optionalKey(Folder),
    }),
    success: LocalAppNow,
    failure: NotDone,
    dependencies: [HttpServerRequest.HttpServerRequest],
  }).annotate(Tool.Destructive, false),
  Tool.make('reload_app', {
    description:
      'Build a Local App again from its code, and run it. Do it after each change. Gives back what is wrong when it does not build or run; until it does, its last good build stays in use.',
    parameters: Schema.Struct({ folder: Folder }),
    success: LocalAppNow,
    failure: NotDone,
  }).annotate(Tool.Destructive, false),
);

const EITHER = 'Say either new or folder.';

const NOT_ADDED = 'That is not a Local App here. Add it first with add_app.';

const TOO_LONG =
  'It is still not running. Look at it again with local_apps in a while.';

const notDone = (message: string) => new NotDone({ message });

const done = <A, R>(
  work: Effect.Effect<
    A,
    { readonly _tag: string; readonly why?: string; readonly message?: string },
    R
  >,
) =>
  work.pipe(
    Effect.timeoutOrElse({
      duration: LONGEST_BUILD,
      orElse: () => notDone(TOO_LONG),
    }),
    Effect.mapError((error) =>
      error instanceof NotDone
        ? error
        : notDone(error.why ?? error.message ?? 'Connect is stopping.'),
    ),
  );

const howItIs = ({
  status,
  local,
}: AppSeenHere): Pick<LocalAppNow, 'state' | 'problem'> => {
  if (local?.building) return { state: 'Building', problem: null };
  if (local?.problem)
    return {
      state: 'Build failed',
      problem: [local.problem.why, ...local.problem.lines].join('\n'),
    };
  switch (status._tag) {
    case 'Crashed':
      return { state: 'Crashed', problem: status.why };
    case 'NotBuilt':
      return { state: 'Not built', problem: null };
    case 'Running':
    case 'Stopped':
      return { state: status._tag, problem: null };
    default:
      return { state: 'Starting', problem: null };
  }
};

const answerFor = (folder: string, app: AppSeenHere): LocalAppNow => ({
  folder,
  app: app.id,
  ...howItIs(app),
});

const localAppsOf = ({ apps }: AppsSeenHere) =>
  apps.flatMap((app) =>
    app.local === null ? [] : [{ folder: app.local.folder, app }],
  );

const addedNow = (server: RunningServer) =>
  Effect.map(Stream.runHead(appsHere(server)), (seen) =>
    Option.match(seen, { onNone: () => [], onSome: localAppsOf }),
  );

const once = (
  server: RunningServer,
  folder: string,
  isSo: (app: AppSeenHere) => boolean,
) =>
  appsHere(server).pipe(
    Stream.map((seen) =>
      localAppsOf(seen).find((one) => one.folder === folder),
    ),
    Stream.filter((found) => found !== undefined && isSo(found.app)),
    Stream.runHead,
    Effect.flatMap(
      Option.match({
        onNone: () => notDone('Connect is stopping.'),
        onSome: (found) => Effect.succeed(found!.app),
      }),
    ),
  );

const isSettled = (app: AppSeenHere, sha256: string) =>
  app.serverSha256 === sha256 &&
  ['Running', 'Crashed', 'Stopped'].includes(app.status._tag);

const builderOf = (server: RunningServer, appId: string) =>
  server.children.apps?.child('localApps', appId);

const onceItRuns = (server: RunningServer, folder: string) =>
  Effect.gen(function* () {
    const { id } = yield* once(
      server,
      folder,
      (app) => builderOf(server, app.id) !== undefined,
    );
    const builds = yield* builderOf(server, id)!.operations.built();
    const built = builds.problem === null ? builds.current : null;
    const app = yield* once(server, folder, (now) =>
      built === null
        ? now.local?.building === null &&
          now.local.history[0]?.at === builds.history[0]?.at
        : isSettled(now, built.serverSha256),
    );
    return answerFor(folder, app);
  });

const appIn = (folder: string) =>
  Effect.gen(function* () {
    const { list } = yield* Folders;
    const above = folder.slice(0, folder.lastIndexOf('/')) || '/';
    const { folders } = yield* list(above, { hidden: true });
    const kind = folders.find(({ path }) => path === folder)?.kind;
    if (kind?._tag === 'Unready') return yield* notDone(kind.missing);
    if (kind?._tag !== 'App')
      return yield* notDone(`There is no Connect App in ${folder}.`);
    const { id, name, icon, description } = kind.app;
    return { id, name, icon, description };
  });

export const localAppTools = (server: RunningServer) =>
  McpServer.toolkit(LocalAppTools).pipe(
    Layer.provide(
      LocalAppTools.toLayer(
        Effect.gen(function* () {
          const { made, placeFor } = yield* LocalApps;
          const folders = yield* Effect.context<Folders>();
          return {
            local_apps: () =>
              Effect.gen(function* () {
                const added = yield* addedNow(server);
                const here = yield* made;
                return {
                  localApps: [
                    ...added.map(({ folder, app }) => answerFor(folder, app)),
                    ...here
                      .filter(
                        ({ path }) =>
                          !added.some(({ folder }) => folder === path),
                      )
                      .map(({ path, kind }) => ({
                        folder: path,
                        app: null,
                        state: 'Not added',
                        problem: kind._tag === 'Unready' ? kind.missing : null,
                      })),
                  ],
                };
              }).pipe(done),
            add_app: ({ new: about, folder: given }) =>
              Effect.gen(function* () {
                if ((about === undefined) === (given === undefined))
                  return yield* notDone(EITHER);
                const folder =
                  about === undefined
                    ? given!.replace(/(?<=.)\/+$/, '')
                    : yield* placeFor(about.id);
                const before = (yield* addedNow(server)).find(
                  (one) => one.folder === folder,
                );
                if (
                  before !== undefined &&
                  before.app.status._tag !== 'Stopped'
                )
                  return yield* notDone(
                    'It is added already. Build it again with reload_app.',
                  );
                const isYes =
                  yield* server.children.assistant.operations.mayAdd({
                    chatId: yield* askingChat,
                    app: about ?? (yield* appIn(folder)),
                    folder,
                    isNew: about !== undefined,
                  });
                if (!isYes) return yield* notDone(NO);
                return folder;
              }).pipe(
                Effect.provideContext(folders),
                Effect.mapError((error) =>
                  error instanceof NotDone
                    ? error
                    : notDone('why' in error ? error.why : error.message),
                ),
                Effect.flatMap((folder) => done(onceItRuns(server, folder))),
              ),
            reload_app: ({ folder }) =>
              Effect.gen(function* () {
                const found = (yield* addedNow(server)).find(
                  (one) => one.folder === folder,
                );
                const builder =
                  found === undefined
                    ? undefined
                    : builderOf(server, found.app.id);
                if (builder === undefined) return yield* notDone(NOT_ADDED);
                yield* builder.operations.built();
                yield* builder.operations.reload();
                return yield* onceItRuns(server, folder);
              }).pipe(done),
          };
        }),
      ),
    ),
  );
