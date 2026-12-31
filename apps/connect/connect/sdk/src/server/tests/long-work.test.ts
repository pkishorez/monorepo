import { Effect, Schema } from 'effect';
import { RpcClient } from 'effect/rpc';
import { describe, expect, it } from 'vitest';
import { Actor, Runtime } from '@kestack/kabuki';
import { client } from '@kestack/rpc-toolkit/rpc/websocket';
import { Memory } from '@kestack/std-toolkit/memory';
import { disk, freePort, listenOn, notesTable } from '../../tests/fixture.ts';
import {
  APP_PATH,
  defineAppContract,
  single,
} from '../../app-contract/index.ts';
import { appHandlersLayer, defineAppServer } from '../index.ts';
import { serveApp } from '../run.ts';

const Now = Schema.Struct({ state: Schema.String });

const Downloads = defineAppContract({
  Start: single({ output: Now }),
  Status: single({ output: Now }),
});

const Download = Actor.define('Download', {
  description: 'One download, which takes longer than the call that begins it',
  state: { Idle: {}, Running: {}, Done: {} },
  message: { Started: {}, Finished: {} },
}).build({
  init: () => ({ state: { _tag: 'Idle' } }),
  states: {
    Idle: { on: { Started: () => ({ state: { _tag: 'Running' } }) } },
    Running: {
      on: { Finished: () => ({ state: { _tag: 'Done' } }) },
      workers: {
        download: {
          run: (self) =>
            Effect.andThen(
              Effect.sleep('50 millis'),
              self.send({ _tag: 'Finished' }),
            ),
        },
      },
    },
    Done: {},
  },
});

const app = (stopped: () => void) =>
  defineAppServer({
    contract: Downloads,
    table: notesTable,
    handlers: appHandlersLayer(
      Downloads,
      Effect.gen(function* () {
        const { root } = yield* Runtime.scoped(Download);
        yield* Effect.addFinalizer(() => Effect.sync(stopped));
        return {
          Start: () =>
            Effect.sync(() => {
              root.send({ _tag: 'Started' });
              return { state: root.state._tag };
            }),
          Status: () => Effect.sync(() => ({ state: root.state._tag })),
        };
      }),
    ),
  });

const ask = (port: number, call: 'Start' | 'Status') =>
  Effect.flatMap(RpcClient.make(Downloads.calls), (downloads) =>
    downloads[call]({}),
  ).pipe(
    Effect.map(({ state }) => state),
    Effect.provide(
      client(Downloads.calls, {
        url: `http://127.0.0.1:${port}${APP_PATH}`,
        key: 'the-key',
      }),
    ),
    Effect.scoped,
  );

describe('handlers that hold a Kabuki Runtime', () => {
  it('go on with the work after the call that began it, whoever is connected, until the server stops', () =>
    Effect.runPromise(
      Effect.gen(function* () {
        const port = yield* freePort;
        let stopped = false;
        yield* Effect.scoped(
          Effect.gen(function* () {
            yield* serveApp(
              app(() => {
                stopped = true;
              }),
              {
                listen: listenOn,
                disk,
                bindTable: (table) => ({
                  layer: Memory.layer(table),
                  setup: Effect.void,
                }),
              },
              { port, key: 'the-key', dataFolder: '/tmp' },
            );
            expect(yield* ask(port, 'Start')).toBe('Running');
            yield* Effect.sleep('150 millis');
            expect(yield* ask(port, 'Status')).toBe('Done');
            expect(stopped).toBe(false);
          }),
        );
        expect(stopped).toBe(true);
      }).pipe(Effect.timeout('10 seconds')),
    ));
});
