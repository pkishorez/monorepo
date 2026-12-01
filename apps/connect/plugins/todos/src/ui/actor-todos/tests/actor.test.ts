import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import type { Scope } from 'effect';
import { describe, expect, it } from 'vitest';
import { Actor, Runtime } from '@kestack/kabuki';
import {
  type AnyPluginServer,
  PluginLinks,
  type PluginInstance,
  type PluginInstances,
} from '@kestack/connect/plugin';
import { inTab } from '@kestack/connect/plugin/tab';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { Store } from '@kestack/std-toolkit/replica';
import { MemoryStore } from '@kestack/std-toolkit/replica/memory';
import todosServer from '../../../server.ts';
import { Todos } from '../index.ts';

const WORK: PluginInstance = {
  computer: 'ada',
  computerName: 'Ada-MacBook',
  name: 'work',
  status: { _tag: 'Ready' },
  reachable: true,
};

const HOME: PluginInstance = { ...WORK, name: 'home' };

const listed = (
  instances: ReadonlyArray<PluginInstance>,
  live: boolean,
): PluginInstances => ({ instances, origins: {}, savedAt: 1_000, live });

const world = Effect.gen(function* () {
  const lists = yield* SubscriptionRef.make(listed([WORK, HOME], false));
  const protocol = yield* inTab(todosServer as unknown as AnyPluginServer, {
    database: 'todos-ui-test',
    table: (source) => Memory.make(source).layer,
  }).pipe(Effect.orDie);
  const links = Layer.succeed(
    PluginLinks,
    PluginLinks.of({
      instances: () => SubscriptionRef.changes(lists),
      protocol: () => protocol,
    }),
  );
  const store = MemoryStore.make();
  return { lists, store, layer: Layer.mergeAll(links, store) };
});

const Host = Actor.define('Host', {
  model: { pick: Schema.NullOr(Schema.String) },
});

const HostLive = Host.build({
  init: () => ({ model: { pick: null } }),
  children: {
    todos: Actor.child(Todos, { props: ({ model }) => ({ pick: model.pick }) }),
  },
});

const run = <A>(effect: Effect.Effect<A, unknown, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const open = Effect.gen(function* () {
  const { lists, store, layer } = yield* world;
  const app = yield* Runtime.scoped(HostLive, { layer });
  const todos = app.root.children.todos;
  const screen = todos.children.screen;
  yield* screen.until(({ props }) => props.instances.length === 2);
  return { lists, store, todos, screen };
});

const titlesOf = (result: {
  readonly _tag: string;
  readonly value?: ReadonlyArray<{ readonly title: string }> | null;
}) =>
  result._tag === 'Pending' ? [] : (result.value ?? []).map((t) => t.title);

describe('Todos', () => {
  it(
    'adds a to-do once the Instance confirms, then keeps it read-only while offline',
    () =>
      run(
        Effect.gen(function* () {
          const { lists, screen } = yield* open;
          const list = yield* screen.until(
            ({ children }) => children.list.length === 1,
          );
          const shown = list.children.list[0]!;
          expect(shown.key).toBe('ada/work');

          screen.send({ _tag: 'Drafted', title: '  Ship it  ' });
          screen.send({ _tag: 'AddAsked' });
          const adding = yield* screen.until(
            ({ model }) => model.adding !== null,
          );
          expect(adding.model.draft).toBe('  Ship it  ');
          const added = yield* screen.until(
            ({ model }) => model.adding === null && model.draft === '',
          );
          expect(added.model.problem).toBeNull();
          yield* shown.until(({ data }) =>
            titlesOf(data.todos.value).includes('Ship it'),
          );

          yield* SubscriptionRef.set(
            lists,
            listed([{ ...WORK, reachable: false }, HOME], true),
          );
          const away = yield* shown.until(({ props }) => !props.writable);
          expect(titlesOf(away.data.todos.value)).toEqual(['Ship it']);

          screen.send({ _tag: 'Drafted', title: 'Refused' });
          screen.send({ _tag: 'AddAsked' });
          const refused = yield* screen.until(
            ({ model }) => model.draft === 'Refused',
          );
          expect(refused.model.adding).toBeNull();

          const row = titlesOf(away.data.todos.value);
          shown.send({ _tag: 'Removed', id: 'none' });
          expect(titlesOf(shown.data.todos.value)).toEqual(row);
        }),
      ),
    20_000,
  );

  it('refuses writes while this device is offline', () =>
    run(
      Effect.gen(function* () {
        const { todos, screen } = yield* open;
        todos.send({ _tag: 'ConnectionChanged', online: false });
        const offline = yield* screen.until(({ props }) => !props.online);
        const shown = offline.children.list[0]!;
        yield* shown.until(({ props }) => !props.writable);
        screen.send({ _tag: 'Drafted', title: 'Later' });
        screen.send({ _tag: 'AddAsked' });
        const after = yield* screen.until(
          ({ model }) => model.draft === 'Later',
        );
        expect(after.model.adding).toBeNull();
      }),
    ));

  it(
    'drops an Instance’s saved to-dos only when a live list no longer has it',
    () =>
      run(
        Effect.gen(function* () {
          const opened = yield* open;
          const { lists, todos, screen } = opened;
          const store = yield* Effect.provide(Store, opened.store);
          const shown = (yield* screen.until(
            ({ children }) => children.list.length === 1,
          )).children.list[0]!;
          screen.send({ _tag: 'Drafted', title: 'Keep me' });
          screen.send({ _tag: 'AddAsked' });
          yield* shown.until(({ data }) =>
            titlesOf(data.todos.value).includes('Keep me'),
          );
          const saved = () =>
            Effect.map(store.list, (all) =>
              all
                .filter(({ replica }) => replica === 'todos')
                .map(({ key }) => key),
            );
          expect(yield* saved()).toContain('ada/work');

          yield* SubscriptionRef.set(lists, listed([HOME], false));
          yield* todos.until(({ model }) => model.instances.length === 1);
          expect(yield* saved()).toContain('ada/work');

          yield* SubscriptionRef.set(lists, listed([HOME], true));
          const dropped = yield* todos.until(({ model }) =>
            model.dropped.includes('ada/work'),
          );
          expect(dropped.model.dropped).toEqual(['ada/work']);
          expect(yield* saved()).not.toContain('ada/work');
        }),
      ),
    20_000,
  );

  it('shows the picked Instance and remembers it on this device', () =>
    run(
      Effect.gen(function* () {
        const { screen } = yield* open;
        screen.send({ _tag: 'PickerOpened' });
        yield* screen.until(({ model }) => model.picking);
        screen.send({ _tag: 'Picked', instance: 'ada/home' });
        const picked = yield* screen.until(
          ({ children }) => children.list[0]?.key === 'ada/home',
        );
        expect(picked.model.picking).toBe(false);
        yield* screen.until(({ data }) => {
          const result = data.remembered.value;
          return (
            result._tag !== 'Pending' &&
            result.value?.[0]?.instance === 'ada/home'
          );
        });
        screen.send({ _tag: 'Picked', instance: 'nowhere/else' });
        expect(screen.model.chosen).toBe('ada/home');
      }),
    ));
});
