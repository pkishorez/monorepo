import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import type { AnyPluginServer } from '@kestack/connect-plugin';
import type { UiComputer } from '@kestack/connect-plugin/ui';
import { inTab } from '@kestack/connect-plugin/tab';
import {
  type Handle,
  handle,
  mount,
  run,
} from '@kestack/connect-plugin/testing';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { MemoryStore } from '@kestack/std-toolkit/replica/memory';
import todosServer from '../../../server/index.ts';
import { Todos, TodosShape } from '../index.ts';

const computer = (id: string, name: string, reachable = true): UiComputer => ({
  id,
  name,
  reachable,
  instances: [{ name: 'default', status: { _tag: 'Ready' }, reachable }],
});

const ada = (reachable = true) => computer('ada', 'Ada-MacBook', reachable);
const studio = (reachable = true) => computer('studio', 'Studio', reachable);

const shownOf = (list: any) =>
  [list.data.live.value, list.data.away.value].flatMap((result: any) =>
    result._tag === 'Pending' ? [] : (result.value ?? []),
  );

const titlesOf = (list: any) =>
  shownOf(list)
    .map((row: any) => `${row.title} @ ${row.place}`)
    .sort();

const open = Effect.gen(function* () {
  const protocols = new Map<string, unknown>();
  for (const id of ['ada', 'studio'])
    protocols.set(
      id,
      yield* inTab(todosServer as unknown as AnyPluginServer, {
        database: `todos-ui-${id}`,
        table: (source) => Memory.bind(source).layer,
      }).pipe(Effect.orDie),
    );
  const mounted = yield* mount(
    { name: 'todos', page: TodosShape, live: Todos },
    {
      computers: [ada(), studio()],
      protocol: (at) => protocols.get(at.computer) as never,
      layer: MemoryStore.make(),
    },
  );
  mounted.go();
  const list = yield* handle(() => mounted.page()?.children.list);
  yield* list.until(({ props }: any) => props.instances !== null);
  return { ...mounted, list };
});

const add = (list: Handle, place: string, title: string) =>
  Effect.gen(function* () {
    list.send({ _tag: 'Picked', place });
    list.send({ _tag: 'Drafted', title });
    list.send({ _tag: 'AddAsked' });
    yield* list.until(
      (now: any) =>
        !now.model.adding && titlesOf(now).includes(`${title} @ ${place}`),
    );
  });

describe('todos', () => {
  it(
    'adds each to-do to the Instance picked, and shows only its to-dos',
    () =>
      run(
        Effect.gen(function* () {
          const { list } = yield* open;
          yield* add(list, 'ada/default', 'Renew the passport');
          yield* add(list, 'studio/default', 'Restart the render queue');
          const both = yield* list.until(
            (now: any) => titlesOf(now).length === 2,
          );
          expect(titlesOf(both)).toEqual([
            'Renew the passport @ ada/default',
            'Restart the render queue @ studio/default',
          ]);
          expect(both.model.draft).toBe('');
          expect(both.model.picked).toBe('studio/default');
        }),
      ),
    20_000,
  );

  it(
    'keeps an away Instance’s to-dos, read-only, and refuses to add to it',
    () =>
      run(
        Effect.gen(function* () {
          const mounted = yield* open;
          const { list } = mounted;
          yield* add(list, 'studio/default', 'Clear old exports');
          yield* mounted.setComputers([ada(), studio(false)]);
          yield* list.until(
            (now: any) =>
              now.props.instances.computers[1].reachable === false &&
              titlesOf(now).includes('Clear old exports @ studio/default'),
          );
          const row = shownOf(list).find(
            (each: any) => each.place === 'studio/default',
          );
          list.send({ _tag: 'Removed', id: row.id });
          const refused = yield* list.until(
            (now: any) => now.model.returned === 1,
          );
          expect(titlesOf(refused)).toContain(
            'Clear old exports @ studio/default',
          );

          list.send({ _tag: 'Drafted', title: 'Back up photos' });
          list.send({ _tag: 'AddAsked' });
          const kept = yield* list.until(
            (now: any) => now.model.draft === 'Back up photos',
          );
          expect(kept.model.adding).toBe(false);

          yield* add(list, 'ada/default', 'Back up photos');
        }),
      ),
    20_000,
  );

  it('refuses to add while this device is offline', () =>
    run(
      Effect.gen(function* () {
        const mounted = yield* open;
        const { list } = mounted;
        yield* mounted.setComputers([ada(), studio()], { online: false });
        yield* list.until((now: any) => now.props.instances.online === false);
        list.send({ _tag: 'Drafted', title: 'Later' });
        list.send({ _tag: 'AddAsked' });
        const after = yield* list.until(
          (now: any) => now.model.draft === 'Later',
        );
        expect(after.model.adding).toBe(false);
      }),
    ));
});
