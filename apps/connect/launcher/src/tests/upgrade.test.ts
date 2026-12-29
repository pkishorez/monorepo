import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NodeHttpServer } from '@effect/platform-node';
import { Effect, Layer, Schedule, Schema, Stream } from 'effect';
import { HttpEffect, HttpServer } from 'effect/http';
import { Rpc, RpcClient, RpcGroup } from 'effect/rpc';
import { Socket } from 'effect/socket';
import { beforeAll, expect, it } from 'vitest';
import {
  fakeDeviceSigning,
  fakeGuard,
  signIn,
} from '@kestack/auth-toolkit/fake';
import { CliPlatform } from '@kestack/cli-platform/node';
import {
  cloudHandler,
  connectTable,
  memoryBucket,
  publish,
  servicesLayer,
  writeLatest,
} from '@kestack/connect-cloud-server';
import type { Built } from '@kestack/connect-cloud-server';
import {
  CloudServerForConnectUi,
  PATH as CLOUD_PATH,
} from '@kestack/connect-contracts/cloud-server/for-connect-ui';
import {
  ConnectServerForConnectUi,
  PATH as CONNECT_PATH,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { publicBucket, releaseBuilt } from '@kestack/connect-releases';
import { readBuilt } from '@kestack/connect-releases/built';
import { FakeWorld } from '@kestack/kabuki/fake';
import { client as overHttp } from '@kestack/rpc-toolkit/rpc/http';
import { client as overWebSocket } from '@kestack/rpc-toolkit/rpc/websocket';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { runLauncher } from '../launcher/index.ts';
import { connectProcessLayer } from '../launcher/services/connect-process/real/index.ts';
import { cloudLayer } from '../services/cloud/real/index.ts';

const PRODUCTION = process.env['UPGRADE_FROM'];

const ADA = {
  id: 'local_YWRhQGtlc3RhY2sudGVzdA',
  email: 'ada@kestack.test',
  name: 'Ada',
};

const world = FakeWorld.make([signIn()], {
  start: { signIn: { accounts: [ADA], active: ADA.id, asking: null } },
});

const Todo = Schema.Struct({
  value: Schema.Struct({ todoId: Schema.String, title: Schema.String }),
});

const TodosAsTheUiSeesThem = RpcGroup.make(
  Rpc.make('AddTodo', {
    payload: {
      todoId: Schema.String,
      title: Schema.String,
      createdAt: Schema.String,
    },
    success: Todo,
  }),
  Rpc.make('Todos', {
    payload: { after: Schema.NullOr(Schema.String) },
    success: Schema.Array(Todo),
    stream: true,
  }),
);

const SHORT = { memoryId: 'short', text: 'Always keep answers short.' };

const ownPort = () =>
  NodeHttpServer.layer(createServer, { host: '127.0.0.1', port: 0 });

const builtAgain = <A extends { readonly server: string }>(part: A) => ({
  ...part,
  server: `${part.server}\n// Built again`,
});

const withTodosBuiltAgain = (built: Built): Built => ({
  ...built,
  apps: built.apps.map((app) => (app.id === 'todos' ? builtAgain(app) : app)),
});

const withConnectBuiltAgain = (built: Built): Built => ({
  ...built,
  connect: builtAgain(built.connect),
});

const rpcOver = <Rpcs extends Rpc.Any, E, R>(
  group: RpcGroup.RpcGroup<Rpcs>,
  protocol: Layer.Layer<RpcClient.Protocol, E, R>,
) =>
  Effect.flatMap(Layer.build(protocol), (context) =>
    RpcClient.make(group).pipe(Effect.provideContext(context)),
  );

const runCloud = (bucket: ReturnType<typeof memoryBucket>) =>
  Effect.gen(function* () {
    const server = yield* HttpServer.HttpServer;
    const cloud = HttpServer.formatAddress(server.address);
    yield* HttpServer.serveEffect(
      HttpEffect.fromWebHandler(
        cloudHandler({
          site: cloud,
          guardFor: (callers, address) => fakeGuard({ callers, address }),
          services: servicesLayer({
            table: Memory.bind(connectTable).layer,
            bucket,
            production:
              PRODUCTION === undefined ? null : publicBucket(PRODUCTION),
            site: cloud,
          }),
        }),
      ),
    );
    return cloud;
  });

const runComputer = (cloud: string) =>
  Effect.scoped(
    runLauncher({
      environment: { name: 'local', cloud },
      name: 'Ada-MacBook',
      pace: { check: 1_000, again: 500, restart: 500 },
    }),
  ).pipe(
    Effect.provide([
      connectProcessLayer,
      cloudLayer(cloud).pipe(Layer.provide(fakeDeviceSigning)),
      ownPort(),
    ]),
    Effect.provide(
      CliPlatform.layer({
        app: 'connect',
        environment: 'local',
        folder: mkdtempSync(join(tmpdir(), 'connect-upgrade-')),
      }),
    ),
  );

class NotYet extends Schema.TaggedError<NotYet>()('NotYet', {
  now: Schema.Unknown,
}) {}

const settled = Effect.fn(function* (
  ask: RpcClient.FromGroup<typeof CloudServerForConnectUi, unknown>,
) {
  const [computer] = (yield* ask['Computers.Get']()).computers;
  const { now } = yield* ask['Apps.Get']();
  if (computer?.status._tag !== 'Online')
    return yield* new NotYet({ now: computer });
  const { address, key } = computer.status;
  const connect = yield* rpcOver(
    ConnectServerForConnectUi,
    overWebSocket(ConnectServerForConnectUi, {
      url: `${address}${CONNECT_PATH}`,
      key,
    }),
  );
  yield* connect['Cloud.Check']().pipe(Effect.timeout('4 seconds'));
  const seen = yield* connect['Apps.Watch']().pipe(
    Stream.filter(
      ({ apps }) =>
        apps.length === computer.apps.length &&
        apps.every(
          ({ id, serverSha256, status }) =>
            status._tag === 'Running' &&
            now.some(
              (app) => app.id === id && app.serverSha256 === serverSha256,
            ),
        ),
    ),
    Stream.runHead,
    Effect.flatMap(Effect.fromOption),
    Effect.timeout('4 seconds'),
  );
  const keys = Object.fromEntries(
    seen.apps.map(({ id, status }) => [
      id,
      status._tag === 'Running' ? status.key : null,
    ]),
  );
  const todos = yield* rpcOver(
    TodosAsTheUiSeesThem,
    overWebSocket(TodosAsTheUiSeesThem, {
      url: `${address}/apps/todos/rpc`,
      key: keys['todos'] ?? '',
    }),
  );
  return {
    serverSha256: computer.serverSha256,
    connectKey: key,
    checkWithCloud: connect['Cloud.Check'](),
    remember: connect['Memories.Add'](SHORT),
    remembered: connect['Memories.Watch']().pipe(
      Stream.runHead,
      Effect.flatMap(Effect.fromOption),
    ),
    keys,
    todos,
  };
});

const eventually = Effect.retry({
  schedule: Schedule.spaced('250 millis'),
  times: 100,
});

beforeAll(() => {
  execFileSync('pnpm', ['-F', '@kestack/connect-cloud', 'build'], {
    stdio: 'ignore',
  });
}, 120_000);

it(
  PRODUCTION === undefined
    ? 'updates to each new build, keeps what Apps and Connect hold, and restarts only what changed'
    : `updates from what ${PRODUCTION} runs to this build, and keeps what Apps and Connect hold`,
  () =>
    Effect.runPromise(
      Effect.gen(function* () {
        const built: Built = yield* readBuilt;
        const updates =
          PRODUCTION === undefined
            ? [withTodosBuiltAgain(built), withConnectBuiltAgain(built)]
            : [];
        const bucket = memoryBucket();
        const offer = (next: Built) =>
          Effect.flatMap(publish(bucket, next), (hash) =>
            writeLatest(bucket, hash),
          );
        yield* offer(built);
        const cloud = yield* runCloud(bucket);
        yield* Effect.forkScoped(runComputer(cloud));
        const ask = yield* rpcOver(
          CloudServerForConnectUi,
          overHttp(CloudServerForConnectUi, { url: `${cloud}${CLOUD_PATH}` }),
        );
        const { computerId } = yield* ask['Computers.Get']().pipe(
          Effect.flatMap(({ computers: [computer] }) =>
            computer === undefined
              ? Effect.fail(new NotYet({ now: 'No Computer' }))
              : Effect.succeed(computer),
          ),
          eventually,
        );
        const { now: apps } = yield* eventually(ask['Apps.Get']());
        for (const { id } of apps)
          yield* ask['Apps.Add']({ computerId, appId: id });

        let before = yield* eventually(settled(ask));
        yield* before.todos.AddTodo({
          todoId: 'first',
          title: 'Water the plants',
          createdAt: '2026-12-21T09:00:00.000Z',
        });

        const remembers = yield* before.remember.pipe(
          Effect.timeout('4 seconds'),
          Effect.as(true),
          Effect.catchCause((why) =>
            PRODUCTION === undefined
              ? Effect.failCause(why)
              : Effect.as(
                  Effect.logWarning('Production cannot remember yet'),
                  false,
                ),
          ),
        );

        const update = Effect.gen(function* () {
          const { update } = yield* ask['Release.Get']();
          if (update !== null) yield* ask['Release.Update']();
          const changed = (yield* ask['Apps.Get']()).now.filter(
            (app) => app.update !== undefined,
          );
          for (const { id } of changed)
            yield* ask['Apps.Update']({ appId: id });
          yield* before.checkWithCloud;
          const { release } = yield* releaseBuilt(latest);
          const after = yield* settled(ask).pipe(
            Effect.filterOrFail(
              ({ serverSha256 }) => serverSha256 === release.connect.server,
              ({ serverSha256 }) => new NotYet({ now: serverSha256 }),
            ),
            eventually,
          );
          const listed = yield* after.todos
            .Todos({ after: null })
            .pipe(Stream.runHead, Effect.flatMap(Effect.fromOption));
          expect(listed.map(({ value }) => value.title)).toEqual([
            'Water the plants',
          ]);
          if (remembers) expect(yield* after.remembered).toEqual([SHORT]);
          const restarts = [
            ...new Set([
              ...(update?.restarts ?? []),
              ...changed.flatMap((app) => app.update?.restarts ?? []),
            ]),
          ];
          expect(after.connectKey === before.connectKey).toBe(
            !restarts.includes('Connect'),
          );
          for (const { id, name } of apps)
            expect(after.keys[id] === before.keys[id], name).toBe(
              !restarts.includes(name),
            );
          before = after;
          return restarts;
        });

        let latest = built;
        if (PRODUCTION !== undefined) yield* update;
        const restarted: Array<ReadonlyArray<string>> = [];
        for (const next of updates) {
          latest = next;
          yield* offer(next);
          restarted.push(yield* update);
        }
        if (PRODUCTION === undefined)
          expect(restarted).toEqual([
            ['Todos'],
            ['Connect', ...apps.map(({ name }) => name)],
          ]);
      }).pipe(
        Effect.scoped,
        Effect.provide([ownPort(), Socket.layerWebSocketConstructorGlobal]),
        Effect.provide(world.layer),
      ),
    ),
  180_000,
);
