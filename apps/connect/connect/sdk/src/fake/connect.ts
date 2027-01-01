import {
  Context,
  Effect,
  Layer,
  Schema,
  Stream,
  SubscriptionRef,
} from 'effect';
import type { FileSystem, Path, Scope } from 'effect';
import { FetchHttpClient } from 'effect/http';
import type { HttpPlatform } from 'effect/http';
import { Socket } from 'effect/socket';
import { Fake } from '@kestack/kabuki/fake';
import { ReplicaMemory } from '@kestack/replica-toolkit/memory';
import { ReplicaRpc } from '@kestack/replica-toolkit/rpc';
import { net, netHttpServerLayer } from '@kestack/rpc-toolkit/rpc/fake';
import type { Net } from '@kestack/rpc-toolkit/rpc/fake';
import { server as portServer } from '@kestack/rpc-toolkit/rpc/message-port';
import type { Port } from '@kestack/rpc-toolkit/rpc/message-port';
import { Memory } from '@kestack/std-toolkit/memory';
import {
  APP_UI_REVISION,
  AppUpdate,
  ConnectUiForAppUi,
  ConnectRefused,
  KeptFile,
  Thing,
} from '../connect/index.ts';
import type { AppServer, FileName } from '../connect/index.ts';
import { fileUrl, Refused } from '../app-contract/index.ts';
import type { AppParts } from '../app-contract/index.ts';
import { handlersOf } from '../server/handlers.ts';
import { serveApp } from '../server/run.ts';
import type { AppServerDefinition } from '../server/define.ts';
import { appUiLayer } from '../ui/frame/index.ts';
import { fakeDisk } from './disk.ts';
import { portPair } from './port.ts';

/** The two Computers of `fakeConnect`, as its controls name them. */
export const fakeComputers = [
  { computerId: 'ada-macbook', name: 'Ada-MacBook', address: '10.0.0.3' },
  { computerId: 'ada-mini', name: 'Ada-Mini', address: '10.0.0.5' },
] as const;

const PORT = 4100;

const DATA_FOLDER = '/data';

const State = Schema.Struct({
  away: Schema.Array(Schema.String),
  full: Schema.Array(Schema.String),
  isHoldingFiles: Schema.Boolean,
  keptFiles: Schema.Array(KeptFile),
  holds: Schema.Array(Schema.Int),
  thing: Schema.NullOr(Thing),
  update: Schema.NullOr(AppUpdate),
  haptics: Schema.Array(Schema.Unknown),
});

type State = typeof State.Type;

const OneComputer = Schema.Struct({
  computerId: Schema.Literals(
    fakeComputers.map(({ computerId }) => computerId),
  ),
});

const RELEASED_AT = '2026-01-05T09:00:00.000Z';

class FakeConnectUi extends Context.Service<
  FakeConnectUi,
  { readonly open: Effect.Effect<Port, never, Scope.Scope> }
>()('ConnectSdk/fake/ConnectUi') {}

const isFile = (file: FileName) => (kept: FileName) =>
  kept.computerId === file.computerId && kept.path === file.path;

const keyOf = ({ computerId, path }: FileName) => `${computerId}/${path}`;

const connectFake = <Parts extends AppParts, Name extends string>(
  definition: AppServerDefinition<Parts, Name>,
  disk: DiskOf,
) =>
  Fake.make({
    name: 'connect',
    state: State,
    initial: {
      away: [],
      full: [],
      isHoldingFiles: false,
      keptFiles: [],
      holds: [],
      thing: null,
      update: null,
      haptics: [],
    },
    controls: {
      GoAway: Fake.control(
        State,
        OneComputer.annotate({
          description:
            'Takes a Computer away, as one that went to sleep: its server stops.',
        }),
        ({ computerId }, state) =>
          SubscriptionRef.update(state, (now) => ({
            ...now,
            away: [...now.away.filter((one) => one !== computerId), computerId],
          })),
      ),
      ComeBack: Fake.control(
        State,
        OneComputer.annotate({
          description:
            'Brings a Computer back: its server starts again with what it held and a new key.',
        }),
        ({ computerId }, state) =>
          SubscriptionRef.update(state, (now) => ({
            ...now,
            away: now.away.filter((one) => one !== computerId),
          })),
      ),
      FillDisk: Fake.control(
        State,
        OneComputer.annotate({
          description:
            'Fills the disk of a Computer: the App there refuses every change.',
        }),
        ({ computerId }, state) =>
          SubscriptionRef.update(state, (now) => ({
            ...now,
            full: [...now.full.filter((one) => one !== computerId), computerId],
          })),
      ),
      FreeDisk: Fake.control(
        State,
        OneComputer.annotate({
          description: 'Makes room on that disk again.',
        }),
        ({ computerId }, state) =>
          SubscriptionRef.update(state, (now) => ({
            ...now,
            full: now.full.filter((one) => one !== computerId),
          })),
      ),
      HoldFiles: Fake.control(
        State,
        Schema.Struct({}).annotate({
          description: 'Holds every file on its way to this device.',
        }),
        (_, state) =>
          SubscriptionRef.update(state, (now) => ({
            ...now,
            isHoldingFiles: true,
          })),
      ),
      LetFilesGo: Fake.control(
        State,
        Schema.Struct({}).annotate({
          description: 'Lets the files held come to this device.',
        }),
        (_, state) =>
          SubscriptionRef.update(state, (now) => ({
            ...now,
            isHoldingFiles: false,
          })),
      ),
      OpenThing: Fake.control(
        State,
        Thing.annotate({
          description:
            'Opens one thing in the App, as a card in a chat or a link does.',
        }),
        (thing, state) =>
          SubscriptionRef.update(state, (now) => ({ ...now, thing })),
      ),
      LeaveThing: Fake.control(
        State,
        Schema.Struct({}).annotate({
          description:
            'Goes from the thing to the App itself, as Back in the browser does.',
        }),
        (_, state) =>
          SubscriptionRef.update(state, (now) => ({ ...now, thing: null })),
      ),
      ReleaseUpdate: Fake.control(
        State,
        Schema.Struct({
          restarts: Schema.Array(Schema.String),
        }).annotate({
          description:
            'Puts out a release with something new for this App, and says which Apps it restarts.',
        }),
        ({ restarts }, state) =>
          SubscriptionRef.update(state, (now) => ({
            ...now,
            update: { restarts, isUpdating: false, problem: null },
          })),
      ),
      PressBack: Fake.control(
        State,
        Schema.Struct({}).annotate({
          title: 'Presses Back',
          description:
            'Presses the Back button of the phone or the browser: what is open on top hears it.',
        }),
        (_, state) =>
          SubscriptionRef.update(state, (now) => ({
            ...now,
            holds: now.holds.slice(0, -1),
          })),
      ),
    },
    layer: (state) =>
      Layer.effect(
        FakeConnectUi,
        Effect.gen(function* () {
          const network = yield* Effect.context<
            Net | Context.Service.Identifier<typeof FetchHttpClient.Fetch>
          >();
          const fetch = Context.get(network, FetchHttpClient.Fetch);
          const scope = yield* Effect.scope;
          const servers = yield* SubscriptionRef.make<
            Readonly<Record<string, AppServer | null>>
          >({});
          const blobs = new Map<string, Blob>();
          let starts = 0;
          let screens = 0;

          const handlersOn = (computerId: string, name: string) =>
            Layer.effect(
              handlersOf<Parts>(),
              Effect.map(handlersOf<Parts>(), (ready) => ({
                ...ready,
                answer: (part) =>
                  definition.contract.parts[part]?.kind === 'mutation'
                    ? (input) =>
                        Effect.gen(function* () {
                          const { full } = yield* SubscriptionRef.get(state);
                          if (full.includes(computerId))
                            return yield* new Refused({
                              why: `The disk of ${name} is full`,
                            });
                          return yield* ready.answer(part)(input);
                        })
                    : ready.answer(part),
              })),
            ).pipe(Layer.provide(definition.handlers));

          for (const { computerId, name, address } of fakeComputers) {
            const table = {
              layer: Memory.layer(definition.table),
              setup: Effect.void,
            };
            const start = Effect.gen(function* () {
              const key = `${computerId}-${++starts}`;
              yield* serveApp(
                { ...definition, handlers: handlersOn(computerId, name) },
                {
                  listen: (port) =>
                    netHttpServerLayer(address, port).pipe(
                      Layer.provide(Layer.succeedContext(network)),
                    ),
                  disk: disk(computerId),
                  bindTable: () => table as never,
                },
                { dataFolder: DATA_FOLDER, port: PORT, key },
              );
              yield* Effect.acquireRelease(
                SubscriptionRef.update(servers, (now) => ({
                  ...now,
                  [computerId]: { url: `http://${address}:${PORT}`, key },
                })),
                () =>
                  SubscriptionRef.update(servers, (now) => ({
                    ...now,
                    [computerId]: null,
                  })),
              );
              return yield* Effect.never;
            });
            yield* SubscriptionRef.changes(state).pipe(
              Stream.map(({ away }) => away.includes(computerId)),
              Stream.changes,
              Stream.switchMap((isAway) =>
                isAway ? Stream.never : Stream.fromEffect(Effect.scoped(start)),
              ),
              Stream.runDrain,
              Effect.orDie,
              Effect.forkScoped,
            );
          }

          const setStatus = (file: FileName, status: KeptFile['status']) =>
            SubscriptionRef.update(state, (now) => ({
              ...now,
              keptFiles: now.keptFiles.map((kept) =>
                isFile(file)(kept) ? { ...kept, status } : kept,
              ),
            }));

          const serverOf = ({ computerId }: FileName) =>
            SubscriptionRef.changes(servers).pipe(
              Stream.map((now) => now[computerId] ?? null),
              Stream.filter((server) => server !== null),
              Stream.runHead,
              Effect.flatMap(Effect.fromOption),
              Effect.orDie,
            );

          const download = (file: FileName) =>
            Effect.gen(function* () {
              const server = yield* serverOf(file);
              const answer = yield* Effect.promise(() =>
                fetch(fileUrl(server, file.path)),
              );
              if (!answer.ok)
                return yield* setStatus(file, {
                  _tag: 'Failed',
                  why: 'The Computer no longer has this file',
                });
              const blob = yield* Effect.promise(() => answer.blob());
              yield* setStatus(file, {
                _tag: 'Downloading',
                done: 0,
                total: blob.size,
              });
              yield* Fake.until(state, ({ isHoldingFiles }) => !isHoldingFiles);
              blobs.set(keyOf(file), blob);
              return yield* setStatus(file, { _tag: 'Kept', size: blob.size });
            });

          const forget = (file: FileName) =>
            Effect.andThen(
              Effect.sync(() => blobs.delete(keyOf(file))),
              SubscriptionRef.update(state, (now) => ({
                ...now,
                keptFiles: now.keptFiles.filter((kept) => !isFile(file)(kept)),
              })),
            );

          const untilBack = Effect.acquireUseRelease(
            Effect.suspend(() => {
              const mine = ++screens;
              return Effect.as(
                SubscriptionRef.update(state, (now) => ({
                  ...now,
                  holds: [...now.holds, mine],
                })),
                mine,
              );
            }),
            (mine) => Fake.until(state, ({ holds }) => !holds.includes(mine)),
            (mine) =>
              SubscriptionRef.update(state, (now) => ({
                ...now,
                holds: now.holds.filter((one) => one !== mine),
              })),
          );

          const handlers = Layer.mergeAll(
            ConnectUiForAppUi.toLayerHandler('About', () =>
              Effect.succeed({
                name: 'Connect UI',
                description: 'A fake Connect UI in the page',
                revision: APP_UI_REVISION,
                minRevision: 1,
              }),
            ),
            ConnectUiForAppUi.toLayerHandler('Computers.Watch', () =>
              Stream.map(SubscriptionRef.changes(servers), (now) => ({
                computers: fakeComputers.map(({ computerId, name }) => ({
                  computerId,
                  name,
                  server: now[computerId] ?? null,
                })),
              })),
            ),
            ConnectUiForAppUi.toLayerHandler('Release.Watch', () =>
              SubscriptionRef.changes(state).pipe(
                Stream.map(({ update }) => update),
                Stream.changes,
                Stream.map((update) => ({
                  update,
                  releasedAt: RELEASED_AT,
                  check: { isChecking: false, problem: null },
                })),
              ),
            ),
            ConnectUiForAppUi.toLayerHandler(
              'Release.Check',
              () => Effect.void,
            ),
            ConnectUiForAppUi.toLayerHandler('Release.Update', () =>
              SubscriptionRef.update(state, (now) => ({
                ...now,
                update: null,
              })),
            ),
            ConnectUiForAppUi.toLayerHandler(
              'Release.StopBuild',
              () => Effect.void,
            ),
            ConnectUiForAppUi.toLayerHandler('Files.Watch', () =>
              Stream.map(
                SubscriptionRef.changes(state),
                ({ keptFiles }) => keptFiles,
              ).pipe(
                Stream.changes,
                Stream.map((files) => ({ files })),
              ),
            ),
            ConnectUiForAppUi.toLayerHandler(
              'Files.Keep',
              ({ computerId, path }) =>
                Effect.gen(function* () {
                  const file = { computerId, path };
                  yield* forget(file);
                  yield* SubscriptionRef.update(state, (now) => ({
                    ...now,
                    keptFiles: [
                      ...now.keptFiles,
                      { ...file, status: { _tag: 'Waiting' as const } },
                    ],
                  }));
                  yield* Effect.forkIn(download(file), scope);
                }),
            ),
            ConnectUiForAppUi.toLayerHandler('Files.Forget', forget),
            ConnectUiForAppUi.toLayerHandler('Files.Open', (file) => {
              const blob = blobs.get(keyOf(file));
              return blob === undefined
                ? Effect.fail(
                    new ConnectRefused({
                      why: 'This file is not kept on this device',
                    }),
                  )
                : Effect.succeed({ file: blob });
            }),
            ConnectUiForAppUi.toLayerHandler('Screen.HoldUntilBack', () =>
              Stream.fromEffectDrain(untilBack),
            ),
            ConnectUiForAppUi.toLayerHandler('Screen.Watch', () =>
              Stream.concat(
                Stream.succeed({
                  safeArea: { top: 0, right: 0, bottom: 0, left: 0 },
                }),
                Stream.never,
              ),
            ),
            ConnectUiForAppUi.toLayerHandler('Things.Watch', () =>
              SubscriptionRef.changes(state).pipe(
                Stream.map(({ thing }) => ({ thing })),
                Stream.changesWith((was, now) => was.thing === now.thing),
              ),
            ),
            ConnectUiForAppUi.toLayerHandler('Things.Show', ({ thing }) =>
              SubscriptionRef.update(state, (now) => ({ ...now, thing })),
            ),
            ConnectUiForAppUi.toLayerHandler('Things.Leave', () =>
              SubscriptionRef.update(state, (now) => ({
                ...now,
                thing: null,
              })),
            ),
            ConnectUiForAppUi.toLayerHandler('Haptics.Play', ({ haptic }) =>
              SubscriptionRef.update(state, (now) => ({
                ...now,
                haptics: [...now.haptics, haptic],
              })),
            ),
          );

          const device = ReplicaMemory.shared();
          return {
            open: Effect.gen(function* () {
              const [mine, theirs] = portPair();
              yield* Layer.build(
                portServer(
                  ConnectUiForAppUi,
                  Layer.merge(handlers, ReplicaRpc.handlers(device.layer())),
                  mine,
                ),
              );
              return theirs;
            }),
          };
        }),
      ),
  });

type DiskOf = (
  computerId: string,
) => Layer.Layer<FileSystem.FileSystem | Path.Path | HttpPlatform.HttpPlatform>;

/**
 * Connect in the page, for an App's Flows and tests: a Connect UI and two
 * Computers, `ada-macbook` and `ada-mini`, each running the App's own server
 * with data of its own.
 *
 * `fakes` go in the App's `FakeWorld`, and `layer` is what its
 * `defineAppUi` is given, over that world. Each build of `layer` is the App
 * opened once more on the same device.
 */
export const fakeConnect = <Parts extends AppParts, Name extends string>({
  server,
  disk = () => fakeDisk(),
}: {
  readonly server: AppServerDefinition<Parts, Name>;
  /** What each Computer's disk holds, the App's data folder being `/data`. */
  readonly disk?: DiskOf;
}) => ({
  fakes: [net, connectFake(server, disk)] as const,
  layer: Layer.unwrap(
    Effect.gen(function* () {
      const { open } = yield* FakeConnectUi;
      const webSocket = yield* Socket.WebSocketConstructor;
      return appUiLayer(server.contract, yield* open).pipe(
        Layer.provide(Layer.succeed(Socket.WebSocketConstructor)(webSocket)),
      );
    }),
  ),
});
