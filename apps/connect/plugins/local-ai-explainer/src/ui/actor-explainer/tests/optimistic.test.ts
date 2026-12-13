import { SubscriptionRef, Stream } from 'effect';
import type { CatalogItem } from '../../../actions.ts';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Deferred, Effect, Layer, type Scope } from 'effect';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Plugin as ServerPlugin } from '@kestack/connect-plugin/server';
import { type Computer, Plugin, Transports } from '@kestack/connect-plugin/ui';
import { Runtime } from '@kestack/kabuki';
import type { LiveInstance } from '@kestack/kabuki/types';
import { MemoryStore } from '@kestack/std-toolkit/replica/memory';
import { ExplainerPlugin } from '../../../plugin.ts';
import server from '../../../server/index.ts';
import page from '../../index.tsx';
import { type Explainer, ExplainerReplica } from '../index.ts';

const ADA: ReadonlyArray<Computer> = [
  { id: 'ada', name: 'Ada-MacBook', online: true },
];

let root: string;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'explainer-optimistic-'));
  vi.stubEnv('PLUGIN_DATA', root);
  writeFileSync(
    join(root, 'series.json'),
    JSON.stringify(
      ['failed', 'ready'].map((state, i) => ({
        id: state,
        topic: state,
        agent: 'codex',
        voice: 'kokoro',
        model: '',
        createdAt: i + 1,
        state,
        progress: state,
        sources: [],
        lessons: i
          ? [
              {
                title: 'Lesson',
                url: '/c/ada/files/lessons/demo/0.mp4',
                transcript: 'Example',
              },
            ]
          : [],
      })),
    ),
  );
});
afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(root, { force: true, recursive: true });
});
vi.mock('../../../server/production.ts', () => ({
  production: () => ({ setup: () => Effect.never }),
}));
const opened = () =>
  Effect.gen(function* () {
    const ada = yield* ServerPlugin.test(ExplainerPlugin, server, {
      computer: 'ada',
    });
    const gate = yield* Deferred.make<void, string>();
    let waiting = false;
    const computers = yield* SubscriptionRef.make(ADA);
    const transport = Transports.fake({
      computers,
      protocol: () =>
        waiting
          ? (Layer.unwrap(
              Effect.as(Deferred.await(gate), ada.protocol),
            ) as never)
          : ada.protocol,
    });
    const app = yield* Runtime.scoped(page.Page.actor, {
      layer: Plugin.layer({
        transport,
        replicas: [ExplainerReplica],
        store: MemoryStore.make(),
      }),
    });
    return {
      app,
      ada,
      gate,
      computers,
      hold: () => {
        waiting = true;
      },
    };
  });

type App = Effect.Success<ReturnType<typeof opened>>['app'];

const seen = (app: App) => {
  const { root } = app;
  return root._tag === 'Shown'
    ? (
        root.children as unknown as {
          readonly app: LiveInstance<typeof Explainer>;
        }
      ).app
    : null;
};

const until = (
  app: App,
  holds: (now: LiveInstance<typeof Explainer>) => boolean,
) =>
  Effect.gen(function* () {
    for (let tries = 0; tries < 300; tries++) {
      const now = seen(app);
      if (now !== null && holds(now)) return;
      yield* Effect.sleep('10 millis');
    }
    throw new Error('it never held');
  });

const rowsOf = (app: App) => {
  const result = seen(app)?.data?.series?.value;
  return result === undefined || result._tag === 'Pending'
    ? []
    : (result.value ?? []);
};

const ready = (app: App) =>
  until(
    app,
    (now) =>
      now.props?.computer.reachable &&
      now.data?.series?.value._tag === 'Success',
  );

const live = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

for (const action of ['Create', 'Retry', 'Mark'] as const) {
  for (const reject of [false, true]) {
    it(
      action +
        ' updates before the reply and ' +
        (reject ? 'rolls back' : 'reconciles'),
      () =>
        live(
          Effect.gen(function* () {
            const { app, ada, gate, hold } = yield* opened();
            yield* ready(app);
            yield* until(app, () => rowsOf(app).length === 2);
            const actor = seen(app)!;
            const hasEdit = (rows: readonly CatalogItem[]) =>
              rows.some((row) =>
                action === 'Create'
                  ? row.topic === 'Effect TS'
                  : action === 'Retry'
                    ? row.id === 'failed' && row.state === 'queued'
                    : row.watched.includes(0),
              );
            const changed = () => hasEdit(rowsOf(app));
            hold();
            if (action === 'Create') {
              actor.send({ _tag: 'Opened' });
              actor.send({
                _tag: 'Edited',
                topic: 'Effect TS',
                agent: 'codex',
                model: '',
                voice: 'kokoro',
              });
              actor.send({ _tag: 'Submitted' });
            } else if (action === 'Retry')
              actor.send({ _tag: 'Retried', id: 'failed' });
            else
              actor.send({
                _tag: 'Watched',
                id: 'ready',
                lesson: 0,
                done: true,
              });
            yield* until(app, changed);
            expect(seen(app)?.model.draft).toBeNull();
            const ids = rowsOf(app).map((row) => row.id);
            const catalog = ada.client.catalog();
            yield* catalog.pipe(
              Stream.take(1),
              Stream.runForEach((rows) =>
                Effect.sync(() => expect(hasEdit(rows)).toBe(false)),
              ),
            );
            if (reject) {
              if (action === 'Create') {
                actor.send({ _tag: 'Opened' });
                actor.send({
                  _tag: 'Edited',
                  topic: 'Another topic',
                  agent: 'claude',
                  model: '',
                  voice: 'gemini',
                });
              }
              yield* Deferred.fail(gate, 'offline');
              yield* until(
                app,
                (now) =>
                  !changed() &&
                  (action === 'Create'
                    ? now.model.unsaved.length === 1
                    : !!now.model.problem),
              );
              if (action === 'Create') {
                expect(seen(app)?.model.draft?.topic).toBe('Another topic');
                expect(seen(app)?.model.unsaved[0]?.id).toBe(ids[0]);
              }
            } else {
              yield* Deferred.succeed(gate, undefined);
              yield* catalog.pipe(
                Stream.filter(hasEdit),
                Stream.runHead,
                Effect.timeout('2 seconds'),
              );
              expect(changed()).toBe(true);
              expect(rowsOf(app).map((row) => row.id)).toEqual(ids);
            }
          }),
        ),
    );
  }
}

it('coalesces playback offline, then saves both the latest position and completion on reconnect', () =>
  live(
    Effect.gen(function* () {
      const { computers, ada, app } = yield* opened();
      yield* ready(app);
      yield* SubscriptionRef.set(
        computers,
        ADA.map((row) => ({ ...row, online: false })),
      );
      yield* until(app, (now) => !now.props.computer.reachable);
      const actor = seen(app)!;
      for (const seconds of [14, 22])
        actor.send({ _tag: 'Position', id: 'ready', lesson: 0, seconds });
      actor.send({ _tag: 'Watched', id: 'ready', lesson: 0, done: true });
      yield* until(app, (now) => now.model.pending.length === 2);
      expect(seen(app)?.model.pending[0]?.seconds).toBe(22);
      yield* SubscriptionRef.set(computers, ADA);
      yield* until(
        app,
        (now) => now.model.pending.length === 0 && now.props.computer.reachable,
      );
      yield* ada.client.positions().pipe(
        Stream.take(1),
        Stream.runForEach((rows) =>
          Effect.sync(() => expect(rows[0]?.detail).toBe('22')),
        ),
      );
      yield* until(app, () =>
        rowsOf(app).some((row) => row.watched.includes(0)),
      );
    }),
  ));
