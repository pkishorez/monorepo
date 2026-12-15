import { Deferred, Effect, Layer, type Scope, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import { Plugin as ServerPlugin } from '@kestack/connect-plugin/server';
import {
  type Computer,
  Plugin,
  ReplicaMemory,
  Transports,
} from '@kestack/connect-plugin/ui';
import { Runtime } from '@kestack/kabuki';
import type { LiveInstance } from '@kestack/kabuki/types';
import { TodosPlugin } from '../../../plugin.ts';
import server from '../../../server/index.ts';
import page from '../../index.tsx';
import { TodoRows } from '../../replica/index.ts';
import type { Todos } from '../index.ts';
import { openOf } from '../logic/shared/index.ts';

const ADA: ReadonlyArray<Computer> = [
  { id: 'ada', name: 'Ada-MacBook', online: true },
];

type Answer = 'answers' | 'waits' | 'fails';

const opened = (options: {
  readonly answer?: () => Answer;
  readonly storage?: ReturnType<typeof ReplicaMemory.layer>;
  readonly offline?: boolean;
  readonly refuse?: Deferred.Deferred<never, string>;
}) =>
  Effect.gen(function* () {
    const ada = yield* ServerPlugin.test(TodosPlugin, server, {
      computer: 'ada',
    });
    const protocol = () => {
      const answer = options.answer?.() ?? 'answers';
      return answer === 'answers'
        ? ada.protocol
        : answer === 'waits'
          ? (Layer.effectContext(
              options.refuse === undefined
                ? Effect.never
                : Deferred.await(options.refuse),
            ) as never)
          : (Layer.effectContext(
              Effect.fail('ada stopped answering'),
            ) as never);
    };
    const transport = options.offline
      ? Transports.fake({ session: Stream.never, protocol })
      : Transports.fake({ computers: ADA, protocol });
    const app = yield* Runtime.scoped(page.Page.actor, {
      layer: Plugin.layer({
        transport,
        collections: [TodoRows],
        ...(options.storage === undefined ? {} : { storage: options.storage }),
      }),
    });
    return { app, ada };
  });

type App = Effect.Success<ReturnType<typeof opened>>['app'];

const seen = (app: App) => {
  const { root } = app;
  return root._tag === 'Shown'
    ? (root.children as unknown as { readonly app: LiveInstance<typeof Todos> })
        .app
    : null;
};

const until = (app: App, holds: (now: LiveInstance<typeof Todos>) => boolean) =>
  Effect.gen(function* () {
    for (let tries = 0; tries < 300; tries++) {
      const now = seen(app);
      if (now !== null && holds(now)) return;
      yield* Effect.sleep('10 millis');
    }
    throw new Error('it never held');
  });

const rowsOf = (app: App) => {
  const result = seen(app)?.data?.todos?.value;
  return result === undefined || result._tag === 'Pending'
    ? []
    : (result.value ?? []);
};

const ready = (app: App) =>
  until(
    app,
    (now) =>
      now.props?.computer.reachable &&
      now.data?.todos?.value._tag === 'Success',
  );

const unsaved = (now: LiveInstance<typeof Todos>) =>
  now.data?.changes?.value.filter(({ status }) => status === 'failed').length;

const titles = (app: App) => rowsOf(app).map(({ title }) => title);

const live = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

describe('Todos', () => {
  it('shows a to-do added on its Computer, as by its agent', () =>
    live(
      Effect.gen(function* () {
        const { app, ada } = yield* opened({});
        yield* ready(app);
        yield* ada.client.add_todo({ title: 'Buy milk' });
        yield* until(app, () =>
          rowsOf(app).some(
            ({ title, $sync }) =>
              title === 'Buy milk' && $sync.status === 'synced',
          ),
        );
        expect(titles(app)).toEqual(['Buy milk']);
      }),
    ));

  it('tries a removal again once its Computer answers', () =>
    live(
      Effect.gen(function* () {
        let answer: Answer = 'answers';
        const { app, ada } = yield* opened({ answer: () => answer });
        const milk = yield* ada.client.add_todo({ title: 'Buy milk' });
        yield* until(app, () => titles(app).includes('Buy milk'));
        answer = 'fails';
        seen(app)?.send({ _tag: 'Removed', id: milk.id });
        yield* until(app, (now) => unsaved(now) === 1);
        answer = 'answers';
        seen(app)?.send({
          _tag: 'RetryAsked',
          id: milk.id,
        });
        yield* until(
          app,
          (now) => unsaved(now) === 0 && titles(app).length === 0,
        );
        expect((yield* ada.client.list_todos()).todos).toEqual([]);
      }),
    ));

  it('marks a to-do done at once, and keeps one its Computer failed to remove', () =>
    live(
      Effect.gen(function* () {
        let answer: Answer = 'answers';
        const { app, ada } = yield* opened({ answer: () => answer });
        const milk = yield* ada.client.add_todo({ title: 'Buy milk' });
        yield* until(app, () => titles(app).includes('Buy milk'));
        answer = 'waits';
        seen(app)?.send({ _tag: 'Marked', id: milk.id, done: true });
        yield* until(app, () => rowsOf(app)[0]?.done === true);
        answer = 'fails';
        seen(app)?.send({ _tag: 'Removed', id: milk.id });
        yield* until(app, (now) => unsaved(now) === 1);
        expect(titles(app)).toEqual(['Buy milk']);
      }),
    ));

  it('tries again only the last of several changes its Computer did not save', () =>
    live(
      Effect.gen(function* () {
        let answer: Answer = 'answers';
        const { app, ada } = yield* opened({ answer: () => answer });
        const milk = yield* ada.client.add_todo({ title: 'Buy milk' });
        yield* until(app, () => titles(app).includes('Buy milk'));
        answer = 'fails';
        seen(app)?.send({ _tag: 'Marked', id: milk.id, done: true });
        seen(app)?.send({ _tag: 'Removed', id: milk.id });
        yield* until(app, (now) => unsaved(now) === 2);
        answer = 'answers';
        seen(app)?.send({ _tag: 'RetryAsked', id: milk.id });
        yield* until(
          app,
          (now) => unsaved(now) === 0 && titles(app).length === 0,
        );
        expect((yield* ada.client.list_todos()).todos).toEqual([]);
      }),
    ));

  it('never says a change was not saved once a newer one to the same to-do was', () =>
    live(
      Effect.gen(function* () {
        const refuse = yield* Deferred.make<never, string>();
        let answer: Answer = 'answers';
        const { app, ada } = yield* opened({ answer: () => answer, refuse });
        const milk = yield* ada.client.add_todo({ title: 'Buy milk' });
        yield* until(app, () => titles(app).includes('Buy milk'));
        answer = 'waits';
        seen(app)?.send({ _tag: 'Marked', id: milk.id, done: true });
        yield* until(app, () => rowsOf(app)[0]?.done === true);
        answer = 'answers';
        seen(app)?.send({ _tag: 'Marked', id: milk.id, done: false });
        yield* until(app, (now) => now.data?.changes?.value.length === 1);
        yield* Deferred.fail(refuse, 'ada stopped answering');
        yield* until(app, (now) => unsaved(now) === 1);
        const now = seen(app)!;
        expect(openOf(now as never)).toMatchObject([
          { id: milk.id, unsaved: false },
        ]);
        now.send({ _tag: 'RetryAsked', id: milk.id });
        yield* Effect.sleep('50 millis');
        expect((yield* ada.client.list_todos()).todos).toMatchObject([
          { done: false },
        ]);
      }),
    ));

  it('shows the to-dos it kept when opened again offline', () =>
    live(
      Effect.gen(function* () {
        const storage = ReplicaMemory.shared().layer();
        yield* Effect.scoped(
          Effect.gen(function* () {
            const { app, ada } = yield* opened({ storage });
            yield* ada.client.add_todo({ title: 'Buy milk' });
            yield* until(app, () => titles(app).includes('Buy milk'));
          }),
        );
        const { app } = yield* opened({ storage, offline: true });
        yield* until(
          app,
          (now) =>
            !now.props?.computer.reachable && titles(app).includes('Buy milk'),
        );
      }),
    ));
});
