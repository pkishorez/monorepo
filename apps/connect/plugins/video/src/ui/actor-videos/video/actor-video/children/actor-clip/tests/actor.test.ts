import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import type { Scope } from 'effect';
import { describe, expect, it } from 'vitest';
import { Actor, Runtime } from '@kestack/kabuki';
import type { AnyPluginServer } from '@kestack/connect-plugin';
import {
  ConnectUiHost,
  type PluginInstances,
} from '@kestack/connect-plugin/ui';
import { inTab } from '@kestack/connect-plugin/tab';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { fakeServer } from '../../../../../../../server/fake.ts';
import { Clip } from '../index.ts';

const listed: PluginInstances = {
  online: true,
  live: true,
  savedAt: 1_000,
  origins: { ada: 'https://ada.example' },
  computers: [
    {
      id: 'ada',
      name: 'Ada-MacBook',
      reachable: true,
      instances: [
        { name: 'default', status: { _tag: 'Ready' }, reachable: true },
      ],
    },
  ],
};

const uiHost = Effect.gen(function* () {
  const lists = yield* SubscriptionRef.make(listed);
  const protocol = yield* inTab(fakeServer as unknown as AnyPluginServer, {
    database: 'video-clip-test',
    table: (source) => Memory.bind(source).layer,
  }).pipe(Effect.orDie);
  return Layer.succeed(
    ConnectUiHost,
    ConnectUiHost.of({
      state: Stream.never,
      toast: () => Effect.void,
      confirm: () => Effect.succeed(true),
      copy: () => Effect.void,
      open: () => Effect.void,
      instances: SubscriptionRef.changes(lists),
      link: () => protocol,
      showStatus: () => Effect.void,
    }),
  );
});

const Block = Schema.NullOr(Schema.Literals(['Offline', 'Away', 'NotRunning']));

const Host = Actor.define('Host', {
  model: {
    n: Schema.Int,
    block: Block,
    heard: Schema.Array(Schema.String),
  },
  message: {
    Heard: { what: Schema.String },
    Blocked: { block: Block },
  },
});

const hostWith = (n: number, block: typeof Block.Type) =>
  Host.build({
    init: () => ({ model: { n, block, heard: [] } }),
    on: {
      Heard: ({ what }, { model }) => ({
        model: { heard: [...model.heard, what] },
      }),
      Blocked: ({ block }) => ({ model: { block } }),
    },
    children: {
      clip: Actor.child(Clip, {
        input: ({ model }) => ({
          key: 'ada/default',
          id: 'seedDone001',
          n: model.n,
        }),
        props: ({ model }) => ({
          removal: { start: 10, end: 12, kind: 'silence' as const },
          previous: null,
          next: 1,
          origins: listed.origins,
          block: model.block,
          computerName: 'Ada-MacBook',
        }),
        emits: {
          Closed: () => ({ _tag: 'Heard', what: 'Closed' }),
          Moved: ({ n }) => ({ _tag: 'Heard', what: `Moved ${n}` }),
        },
      }),
    },
  });

const run = <A>(effect: Effect.Effect<A, unknown, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const open = (n: number, block: typeof Block.Type = null) =>
  Effect.gen(function* () {
    const layer = yield* uiHost;
    const app = yield* Runtime.scoped(hostWith(n, block), { layer });
    return { app, clip: app.root.children.clip };
  });

describe('Clip', () => {
  it(
    'makes the clip of its cut as it opens',
    () =>
      run(
        Effect.gen(function* () {
          const { clip } = yield* open(0);
          expect(clip.model.making).toBe(true);
          const made = yield* clip.until(({ model }) => !model.making);
          expect(made.model.problem).toBeNull();
          expect(made.model.clip?.ref).toMatch(
            /^\/plugin-assets\/.+\/clips\/0-/,
          );
          expect(made.model.clip?.removed.length).toBeGreaterThan(0);
        }),
      ),
    20_000,
  );

  it(
    'says why a clip failed, and makes it again on Try again',
    () =>
      run(
        Effect.gen(function* () {
          const { clip } = yield* open(9_999);
          const failed = yield* clip.until(({ model }) => !model.making);
          expect(failed.model.problem).toContain('has no cut 9999');
          clip.send({ _tag: 'RetryAsked' });
          const again = yield* clip.until(({ model }) => model.making);
          expect(again.model.problem).toBeNull();
          yield* clip.until(({ model }) => !model.making);
        }),
      ),
    20_000,
  );

  it(
    'waits for its Computer, and makes the clip once it is back',
    () =>
      run(
        Effect.gen(function* () {
          const { app, clip } = yield* open(0, 'Away');
          yield* Effect.sleep('200 millis');
          expect(clip.model).toMatchObject({ making: true, clip: null });
          clip.send({ _tag: 'RetryAsked' });
          app.root.send({ _tag: 'Blocked', block: null });
          const made = yield* clip.until(({ model }) => model.clip !== null);
          expect(made.model.problem).toBeNull();
        }),
      ),
    20_000,
  );

  it(
    'tells its parent to move to another cut, or to close',
    () =>
      run(
        Effect.gen(function* () {
          const { app, clip } = yield* open(0, 'Away');
          clip.send({ _tag: 'MoveAsked', n: 1 });
          clip.send({ _tag: 'Dismissed' });
          const host = yield* app.root.until(
            ({ model }) => model.heard.length === 2,
          );
          expect(host.model.heard).toEqual(['Moved 1', 'Closed']);
        }),
      ),
    20_000,
  );
});
