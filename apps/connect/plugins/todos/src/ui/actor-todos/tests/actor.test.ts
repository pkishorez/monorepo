import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import type { AnyPluginServer } from '@kestack/connect/plugin';
import type { UiComputer } from '@kestack/connect/plugin/ui';
import { inTab } from '@kestack/connect/plugin/tab';
import { found, handle, mount, run } from '@kestack/connect/plugin/testing';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { Store } from '@kestack/std-toolkit/replica';
import { MemoryStore } from '@kestack/std-toolkit/replica/memory';
import todosServer from '../../../server.ts';
import todos from '../../index.ts';

const ada = (
  reachable = true,
  names: ReadonlyArray<string> = ['work', 'home'],
): UiComputer => ({
  id: 'ada',
  name: 'Ada-MacBook',
  reachable,
  instances: names.map((name) => ({
    name,
    status: { _tag: 'Ready' },
    reachable,
  })),
});

const titlesOf = (result: {
  readonly _tag: string;
  readonly value?: ReadonlyArray<{ readonly title: string }> | null;
}) =>
  result._tag === 'Pending' ? [] : (result.value ?? []).map((t) => t.title);

const open = Effect.gen(function* () {
  const protocol = yield* inTab(todosServer as unknown as AnyPluginServer, {
    database: 'todos-ui-test',
    table: (source) => Memory.make(source).layer,
  }).pipe(Effect.orDie);
  const store = MemoryStore.make();
  const mounted = yield* mount(todos, {
    computers: [ada()],
    protocol: () => protocol,
    layer: store,
  });
  return { ...mounted, store };
});

const screenOf = (mounted: Effect.Success<typeof open>) =>
  handle(() => mounted.page()?.children.Instance?.children.screen);

describe('todos', () => {
  it(
    'opens an Instance from the list, adds a to-do, then keeps it read-only while its Computer is away',
    () =>
      run(
        Effect.gen(function* () {
          const mounted = yield* open;
          mounted.go();
          const root = yield* handle(() => mounted.page());
          yield* root.until(
            ({ data }: any) => data.instances.value?.computers.length === 1,
          );
          mounted.go({ _tag: 'Instance', computer: 'ada', name: 'work' });
          const screen = yield* screenOf(mounted);
          const list = yield* handle(() => screen.children.list[0]);
          expect(list.key).toBe('ada/work');

          screen.send({ _tag: 'Drafted', title: '  Ship it  ' });
          screen.send({ _tag: 'AddAsked' });
          yield* screen.until(
            ({ model }: any) => model.adding === null && model.draft === '',
          );
          yield* list.until(({ data }: any) =>
            titlesOf(data.todos.value).includes('Ship it'),
          );

          yield* mounted.setComputers([ada(false)]);
          yield* list.until(({ props }: any) => !props.writable);
          screen.send({ _tag: 'Drafted', title: 'Refused' });
          screen.send({ _tag: 'AddAsked' });
          const refused = yield* screen.until(
            ({ model }: any) => model.draft === 'Refused',
          );
          expect(refused.model.adding).toBeNull();
        }),
      ),
    20_000,
  );

  it('refuses writes while this device is offline', () =>
    run(
      Effect.gen(function* () {
        const mounted = yield* open;
        mounted.go({ _tag: 'Instance', computer: 'ada', name: 'work' });
        const screen = yield* screenOf(mounted);
        yield* mounted.setComputers([ada()], { online: false });
        const list = yield* handle(() => screen.children.list[0]);
        yield* list.until(({ props }: any) => !props.writable);
        screen.send({ _tag: 'Drafted', title: 'Later' });
        screen.send({ _tag: 'AddAsked' });
        const after = yield* screen.until(
          ({ model }: any) => model.draft === 'Later',
        );
        expect(after.model.adding).toBeNull();
      }),
    ));

  it(
    'drops an Instance’s saved to-dos only when a live list no longer has it',
    () =>
      run(
        Effect.gen(function* () {
          const mounted = yield* open;
          const store = yield* Effect.provide(Store, mounted.store);
          mounted.go({ _tag: 'Instance', computer: 'ada', name: 'work' });
          const screen = yield* screenOf(mounted);
          const list = yield* handle(() => screen.children.list[0]);
          screen.send({ _tag: 'Drafted', title: 'Keep me' });
          screen.send({ _tag: 'AddAsked' });
          yield* list.until(({ data }: any) =>
            titlesOf(data.todos.value).includes('Keep me'),
          );
          const saved = () =>
            Effect.map(store.list, (all) =>
              all
                .filter(({ replica }) => replica === 'todos')
                .map(({ key }) => key),
            );
          expect(yield* saved()).toContain('ada/work');

          mounted.go();
          const root = yield* handle(() => mounted.page());
          yield* mounted.setComputers([ada(true, ['home'])], { live: false });
          expect(yield* saved()).toContain('ada/work');

          yield* mounted.setComputers([ada(true, ['home'])], { live: true });
          const dropped = yield* root.until(({ model }: any) =>
            model.dropped.includes('ada/work'),
          );
          expect(dropped.model.dropped).toEqual(['ada/work']);
          expect(yield* saved()).not.toContain('ada/work');
        }),
      ),
    20_000,
  );

  it('goes home from the list, and to an Instance’s Status Page from its screen', () =>
    run(
      Effect.gen(function* () {
        const mounted = yield* open;
        mounted.go();
        const root = yield* handle(() => mounted.page());
        root.send({ _tag: 'UpAsked' });
        yield* found(() => mounted.moved.find((each) => each._tag === 'Home'));
        mounted.go({ _tag: 'Instance', computer: 'ada', name: 'home' });
        const screen = yield* screenOf(mounted);
        yield* screen.until(({ data }: any) => data.instances.value !== null);
        screen.send({ _tag: 'StatusAsked' });
        const status = yield* found(() =>
          mounted.moved.find((each) => each._tag === 'Status'),
        );
        expect(status).toEqual({
          _tag: 'Status',
          plugin: 'todos',
          at: { computer: 'ada', name: 'home' },
        });
      }),
    ));
});
