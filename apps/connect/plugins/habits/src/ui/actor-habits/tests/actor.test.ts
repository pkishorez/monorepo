import { Effect, Layer, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import type { AnyPluginServer } from '@kestack/connect-plugin';
import { Host, instanceApi } from '@kestack/connect-plugin/ui';
import { inTab } from '@kestack/connect-plugin/tab';
import { found, handle, mount, run } from '@kestack/connect-plugin/testing';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { MemoryStore } from '@kestack/std-toolkit/replica/memory';
import { dayOf, HabitsPlugin } from '@kestack/connect-plugin-habits/api';
import habitsServer from '../../../server/index.ts';
import { Habits, HabitsShape } from '../index.ts';

const habits = { name: 'habits', page: HabitsShape, live: Habits };

const open = (sure = true) =>
  Effect.gen(function* () {
    const protocol = yield* inTab(habitsServer as unknown as AnyPluginServer, {
      database: 'habits-ui-test',
      table: (source) => Memory.bind(source).layer,
    }).pipe(Effect.orDie);
    const toasts: Array<{ readonly text: string; readonly tone: string }> = [];
    const asked: Array<string> = [];
    const host = Layer.succeed(
      Host,
      Host.of({
        state: Stream.never,
        toast: (text, tone = 'info') =>
          Effect.sync(() => void toasts.push({ text, tone })),
        confirm: ({ title }) =>
          Effect.sync(() => {
            asked.push(title);
            return sure;
          }),
        copy: () => Effect.void,
        open: () => Effect.void,
      }),
    );
    const mounted = yield* mount(habits, {
      layer: Layer.mergeAll(
        instanceApi(HabitsPlugin, protocol),
        host,
        MemoryStore.make(),
      ),
    });
    mounted.go();
    const root = yield* handle(() => mounted.page());
    const list = yield* handle(() => root.children.list);
    yield* root.until(({ data }: any) => data.watched.value?._tag === 'Heard');
    return { mounted, root, list, toasts, asked };
  });

const namesOf = (list: any) => list.props.habits.map(({ name }: any) => name);

describe('habits', () => {
  it('adds a habit, ticks today off, and opens its page', () =>
    run(
      Effect.gen(function* () {
        const { mounted, root, list } = yield* open();
        list.send({ _tag: 'Drafted', name: '  Read  ' });
        list.send({ _tag: 'AddAsked' });
        const added = yield* list.until(
          (now: any) => namesOf(now).includes('Read') && now.model.draft === '',
        );
        const [read] = added.props.habits;
        const today = dayOf(new Date());

        list.send({ _tag: 'DayToggled', id: read.id, day: today });
        yield* list.until(({ props }: any) =>
          props.habits[0].days.includes(today),
        );

        list.send({ _tag: 'HabitOpened', id: read.id });
        const screen = yield* handle(() => mounted.page()?.children.habit[0]);
        expect(screen.props.habit.name).toBe('Read');
        expect(root.props.route.page).toEqual({ _tag: 'Habit', id: read.id });
      }),
    ));

  it('renames a habit from its page, even when it goes back to the list straight after', () =>
    run(
      Effect.gen(function* () {
        const { mounted, list } = yield* open();
        list.send({ _tag: 'Drafted', name: 'Walk' });
        list.send({ _tag: 'AddAsked' });
        const [walk] = (yield* list.until(
          (now: any) => namesOf(now).length === 1,
        )).props.habits;
        mounted.go({ _tag: 'Habit', id: walk.id });
        const screen = yield* handle(() => mounted.page()?.children.habit[0]);
        screen.send({ _tag: 'RenameOpened' });
        screen.send({ _tag: 'NameTyped', name: 'Walk the dog' });
        screen.send({ _tag: 'RenameAsked' });
        screen.send({ _tag: 'BackAsked' });
        yield* found(() =>
          mounted.page()?.props.route.page === undefined ? true : null,
        );
        yield* handle(() => mounted.page()).pipe(
          Effect.flatMap((root) =>
            root.until(
              (now: any) => Object.keys(now.model.renaming).length === 0,
            ),
          ),
        );
        yield* list.until((now: any) => namesOf(now).includes('Walk the dog'));
      }),
    ));

  it('deletes a habit once the person is sure, back on the list', () =>
    run(
      Effect.gen(function* () {
        const { mounted, list, asked } = yield* open();
        list.send({ _tag: 'Drafted', name: 'Swim' });
        list.send({ _tag: 'AddAsked' });
        const [swim] = (yield* list.until(
          (now: any) => namesOf(now).length === 1,
        )).props.habits;
        mounted.go({ _tag: 'Habit', id: swim.id });
        const screen = yield* handle(() => mounted.page()?.children.habit[0]);
        screen.send({ _tag: 'RemoveAsked' });
        yield* list.until((now: any) => namesOf(now).length === 0);
        expect(asked).toEqual(['Delete “Swim”?']);
        expect(mounted.page()?.props.route.page).toBeUndefined();
      }),
    ));

  it('keeps a habit the person was not sure to delete', () =>
    run(
      Effect.gen(function* () {
        const { mounted, list, asked } = yield* open(false);
        list.send({ _tag: 'Drafted', name: 'Stretch' });
        list.send({ _tag: 'AddAsked' });
        const [stretch] = (yield* list.until(
          (now: any) => namesOf(now).length === 1,
        )).props.habits;
        mounted.go({ _tag: 'Habit', id: stretch.id });
        const screen = yield* handle(() => mounted.page()?.children.habit[0]);
        screen.send({ _tag: 'RemoveAsked' });
        yield* found(() => (asked.length === 1 ? true : null));
        yield* Effect.sleep('50 millis');
        expect(namesOf(list)).toEqual(['Stretch']);
        expect(mounted.page()?.props.route.page).toEqual({
          _tag: 'Habit',
          id: stretch.id,
        });
      }),
    ));

  it('says why a tick did not take, and turns it back', () =>
    run(
      Effect.gen(function* () {
        const { list, toasts } = yield* open();
        list.send({ _tag: 'Drafted', name: 'Read' });
        list.send({ _tag: 'AddAsked' });
        yield* list.until((now: any) => namesOf(now).length === 1);
        const read = list.props.habits[0];
        list.send({ _tag: 'DayToggled', id: read.id, day: '2026-02-29' });
        yield* found(() =>
          toasts.find(
            ({ text }) => text === 'Could not mark “Read”. Try again.',
          ),
        );
        const after = yield* list.until(
          ({ model }: any) => Object.keys(model.flips).length === 0,
        );
        expect(after.props.habits[0].days).toEqual([]);
      }),
    ));
});
