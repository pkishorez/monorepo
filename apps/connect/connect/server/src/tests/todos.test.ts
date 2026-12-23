import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NodeHttpServer } from '@effect/platform-node';
import { Effect, Layer, Ref, Schema, Stream } from 'effect';
import { HttpRouter, HttpServer } from 'effect/http';
import { Rpc, RpcClient, RpcGroup } from 'effect/rpc';
import { Socket } from 'effect/socket';
import { beforeAll, expect, it } from 'vitest';
import {
  ConnectServerForCloudUi,
  PATH as CLOUD_UI_PATH,
} from '@kestack/connect-contracts/connect-server/for-cloud-ui';
import type { WantedApp } from '@kestack/connect-contracts/cloud-server/for-connect-server';
import type { AppStatus } from '@kestack/connect-contracts/connect-server/for-cloud-ui';
import { processesLayer } from '@kestack/cli-platform/node';
import { Runtime } from '@kestack/kabuki';
import { client } from '@kestack/rpc-toolkit/rpc/websocket';
import { Server } from '../actor-server/index.ts';
import { routesFor } from '../run-server.ts';
import { nodeForwardingLayer } from '../services/forwarding/real/index.ts';
import { KEY, standIns, wanted } from './connect.ts';

const TODOS = join(import.meta.dirname, '../../../../apps/todos');
const BUILT = join(TODOS, 'dist');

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
  Rpc.make('TodosAfter', {
    payload: { after: Schema.NullOr(Schema.String) },
    success: Schema.Array(Todo),
  }),
);

const rpcAt = <Rpcs extends Rpc.Any>(
  group: RpcGroup.RpcGroup<Rpcs>,
  url: string,
  key: string,
) =>
  Effect.flatMap(Layer.build(client(group, { url, key })), (protocol) =>
    RpcClient.make(group).pipe(Effect.provideContext(protocol)),
  );

beforeAll(() => {
  execFileSync('pnpm', ['-F', '@kestack/connect-app-todos', 'build'], {
    stdio: 'ignore',
  });
}, 60_000);

it(
  'runs the built Todos server for its UI, and keeps its data while it is stopped',
  () =>
    Effect.runPromise(
      Effect.gen(function* () {
        const manifest = JSON.parse(
          readFileSync(join(BUILT, 'app.json'), 'utf8'),
        );
        const data = mkdtempSync(join(tmpdir(), 'connect-todos-'));
        const apps = yield* Ref.make<ReadonlyArray<WantedApp>>([
          { ...wanted('todos', manifest.version), needs: manifest.needs },
        ]);
        const server = yield* HttpServer.HttpServer;
        const local = HttpServer.formatAddress(server.address);
        const services = yield* Layer.build(
          Layer.mergeAll(
            standIns({
              apps,
              withData: [],
              files: () => join(BUILT, 'server.mjs'),
              dataFolder: () => data,
            }),
            processesLayer,
            nodeForwardingLayer,
          ),
        );
        const runtime = yield* Runtime.scoped(Server, {
          layer: Layer.succeedContext(services),
          input: {
            computerId: 'ada-macbook',
            version: '1.0.0',
            connect: local,
            pace: { again: 200, longest: 1_000 },
          },
        });
        yield* Layer.build(
          HttpRouter.serve(routesFor({ key: KEY, server: runtime.root }), {
            disableListenLog: true,
          }).pipe(Layer.provide(Layer.succeedContext(services))),
        );
        const ws = local.replace(/^http/, 'ws');
        const ui = yield* rpcAt(
          ConnectServerForCloudUi,
          `${ws}${CLOUD_UI_PATH}`,
          KEY,
        );
        const becomes = (wantedStatus: AppStatus['_tag']) =>
          ui.Apps().pipe(
            Stream.flatMap(({ apps: [app] }) =>
              app?.status._tag === wantedStatus
                ? Stream.succeed(app.status)
                : Stream.empty,
            ),
            Stream.runHead,
            Effect.flatMap(Effect.fromOption),
            Effect.timeout('10 seconds'),
          );
        const openTodos = Effect.flatMap(becomes('Running'), (status) =>
          rpcAt(
            TodosAsTheUiSeesThem,
            `${ws}/apps/todos/rpc`,
            status._tag === 'Running' ? status.key : '',
          ),
        );
        const cloudSays = (state: WantedApp['state']) =>
          Effect.andThen(
            Ref.update(apps, (all) => all.map((app) => ({ ...app, state }))),
            ui.CheckWithCloud(),
          );
        const todos = yield* openTodos;
        yield* todos.AddTodo({
          todoId: 'first',
          title: 'Water the plants',
          createdAt: '2026-12-21T09:00:00.000Z',
        });
        const listed = yield* todos.TodosAfter({ after: null });
        expect(listed.map(({ value }) => value.title)).toEqual([
          'Water the plants',
        ]);
        expect(existsSync(join(data, 'app.sqlite'))).toBe(true);
        yield* cloudSays('Stopped');
        yield* becomes('Stopped');
        yield* cloudSays('Running');
        const again = yield* (yield* openTodos).TodosAfter({ after: null });
        expect(again.map(({ value }) => value.title)).toEqual([
          'Water the plants',
        ]);
      }).pipe(
        Effect.scoped,
        Effect.provide(
          Layer.merge(
            NodeHttpServer.layer(createServer, { host: '127.0.0.1', port: 0 }),
            Socket.layerWebSocketConstructorGlobal,
          ),
        ),
      ),
    ),
  30_000,
);
