import { Effect, Layer, type Scope, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import { Plugin as ServerPlugin } from '@kestack/connect-plugin/server';
import { type Computer, Plugin, Transports } from '@kestack/connect-plugin/ui';
import { Runtime } from '@kestack/kabuki';
import type { LiveInstance } from '@kestack/kabuki/types';
import { MemoryStore } from '@kestack/std-toolkit/replica/memory';
import { TodosPlugin } from '../../../plugin.ts';
import server from '../../../server.ts';
import page from '../../index.tsx';
import { type Todos, TodosReplica } from '../index.ts';

const ADA: ReadonlyArray<Computer> = [
  { id: 'ada', name: 'Ada-MacBook', online: true },
];

type Answer = 'answers' | 'waits' | 'fails';

const opened = (options: {
  readonly answer?: () => Answer;
  readonly store?: ReturnType<typeof MemoryStore.make>;
  readonly offline?: boolean;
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
          ? Layer.effectContext(Effect.never)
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
        replicas: [TodosReplica],
        ...(options.store === undefined ? {} : { store: options.store }),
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

const titles = (app: App) => rowsOf(app).map(({ title }) => title);

const live = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const added = (app: App, title: string) => {
  seen(app)?.send({ _tag: 'Drafted', title });
  seen(app)?.send({ _tag: 'AddAsked' });
};

describe('Todos', () => {
  it('shows an added to-do at once, before its Computer answers', () =>
    live(
      Effect.gen(function* () {
        let answer: Answer = 'answers';
        const { app } = yield* opened({ answer: () => answer });
        yield* ready(app);
        answer = 'waits';
        added(app, 'Buy milk');
        yield* until(app, () => titles(app).includes('Buy milk'));
        expect(rowsOf(app)[0]?._meta).toBeUndefined();
      }),
    ));

  it('keeps the to-do once its Computer answers', () =>
    live(
      Effect.gen(function* () {
        const { app, ada } = yield* opened({});
        yield* ready(app);
        added(app, 'Buy milk');
        yield* until(app, () =>
          rowsOf(app).some(
            ({ title, _meta }) => title === 'Buy milk' && _meta !== undefined,
          ),
        );
        expect(titles(app)).toEqual(['Buy milk']);
        const { todos } = yield* ada.client.list_todos();
        expect(todos.map(({ title }) => title)).toEqual(['Buy milk']);
      }),
    ));

  it('sets an added to-do apart, to try again, when its Computer fails', () =>
    live(
      Effect.gen(function* () {
        let answer: Answer = 'answers';
        const { app } = yield* opened({ answer: () => answer });
        yield* ready(app);
        answer = 'fails';
        added(app, 'Buy milk');
        yield* until(
          app,
          (now) =>
            now.model.unsaved.length === 1 && !titles(app).includes('Buy milk'),
        );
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
        yield* until(app, (now) => now.model.unsaved.length === 1);
        expect(titles(app)).toEqual(['Buy milk']);
      }),
    ));

  it('shows the to-dos it kept when opened again offline', () =>
    live(
      Effect.gen(function* () {
        const store = MemoryStore.make();
        yield* Effect.scoped(
          Effect.gen(function* () {
            const { app, ada } = yield* opened({ store });
            yield* ada.client.add_todo({ title: 'Buy milk' });
            yield* until(app, () => titles(app).includes('Buy milk'));
          }),
        );
        const { app } = yield* opened({ store, offline: true });
        yield* until(
          app,
          (now) =>
            !now.props?.computer.reachable && titles(app).includes('Buy milk'),
        );
      }),
    ));
});
