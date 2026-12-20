import { Effect, SubscriptionRef } from 'effect';
import { describe, expect, it } from 'vitest';
import { markedOf } from '../children/actor-inside/index.ts';
import {
  actionsOf,
  headingOf,
  rowsOf,
} from '../children/actor-inside/shared/index.ts';
import {
  hasScenes,
  scenesOf,
  whereOf,
} from '../children/actor-scenes/shared/index.ts';
import { fakesOf, hasFakes } from '../children/actor-world/shared/index.ts';
import { inputOf, quickOf, shownOf, tabsOf } from '../shared/index.ts';
import { CLOCK, TOLD, TREE, branch, devtools, run, settle } from './session.ts';

describe('the Panel', () => {
  it('keeps its size and tab each time one changes', () =>
    run(
      Effect.gen(function* () {
        const { app, panel, kept } = yield* devtools();
        yield* panel({ _tag: 'Sized', size: 'full' });
        yield* panel({ _tag: 'Switched', tab: 'world' });
        yield* panel({ _tag: 'Toggled' });
        expect(app.root.model.size).toBe('min');
        yield* panel({ _tag: 'Toggled' });
        expect(kept).toEqual([
          { size: 'full', tab: 'inside' },
          { size: 'full', tab: 'world' },
          { size: 'min', tab: 'world' },
          { size: 'half', tab: 'world' },
        ]);
      }),
    ));

  it('asks nothing of the app while it is minimized, until it is opened', () =>
    run(
      Effect.gen(function* () {
        const { panel, inside } = yield* devtools({ size: 'min' });
        expect(inside().model.root).toBeNull();
        yield* panel({ _tag: 'Sized', size: 'half' });
        expect(inside().model.root).toEqual(TREE);
      }),
    ));

  it('gives up half the screen to show where an Actor is', () =>
    run(
      Effect.gen(function* () {
        const { app, toInside } = yield* devtools({ size: 'full' });
        yield* toInside({ _tag: 'Located', address: 'App/header' });
        expect(app.root.model.size).toBe('half');
      }),
    ));
});

describe('Inside', () => {
  it('opens what one Actor can do, and closes it', () =>
    run(
      Effect.gen(function* () {
        const { inside, toInside } = yield* devtools();
        expect(inside().model.acting).toBe(false);
        expect(actionsOf(inside())).toBeNull();
        yield* toInside({ _tag: 'Opened', address: 'App' });
        expect(headingOf(inside())).toEqual({
          name: 'App',
          note: 'Open',
          tone: null,
          under: 5,
        });
        expect(
          actionsOf(inside())?.map(({ id, label, can, why }) => [
            id,
            label,
            can,
            why,
          ]),
        ).toEqual([
          ['SignedOut', 'Signed out', true, null],
          ['Renamed', 'Rename', false, 'Only while Shut'],
        ]);
        yield* toInside({ _tag: 'Closed' });
        expect(inside().model.acting).toBe(false);
      }),
    ));

  it('counts n of m actions on each row, and none for an Actor with none described', () =>
    run(
      Effect.gen(function* () {
        const { inside, toInside, tree } = yield* devtools();
        const counts = () => rowsOf(inside()).map(({ actions }) => actions);
        expect(counts()[0]).toEqual({ can: 1, all: 2 });
        yield* toInside({ _tag: 'Turned', id: 'App' });
        expect(rowsOf(inside())).toHaveLength(1);
        yield* SubscriptionRef.set(
          tree,
          branch('App', {
            actions: { can: 0, all: 3 },
            children: [
              branch('App/header', {
                actor: 'Header',
                slot: 'header',
                actions: { can: 0, all: 0 },
              }),
            ],
          }),
        );
        yield* toInside({ _tag: 'Turned', id: 'App' });
        expect(counts()).toEqual([{ can: 0, all: 3 }, null]);
      }),
    ));

  it('folds a long list into one line, opened with a tap', () =>
    run(
      Effect.gen(function* () {
        const { inside, toInside } = yield* devtools();
        const lines = () =>
          rowsOf(inside()).map(({ name, note, guides, last }) => [
            name,
            note,
            guides?.length ?? null,
            last,
          ]);
        expect(lines()).toEqual([
          ['App', 'Open', null, true],
          ['Header', '', 0, false],
          ['Todos', '4', 0, true],
        ]);
        yield* toInside({ _tag: 'Turned', id: 'App#todos' });
        expect(lines().slice(3)).toEqual([
          ['Todo', 'Open', 1, false],
          ['Todo', 'Open', 1, false],
          ['Todo', 'Open', 1, false],
          ['Todo', 'Open', 1, true],
        ]);
      }),
    ));

  it('sends an action to the Actor whose actions are open', () =>
    run(
      Effect.gen(function* () {
        const { sent, toInside } = yield* devtools();
        yield* toInside({ _tag: 'Opened', address: 'App/header' });
        yield* toInside({ _tag: 'Ran', message: { _tag: 'SignedOut' } });
        expect(sent).toEqual([
          { to: 'App/header', message: { _tag: 'SignedOut' } },
        ]);
      }),
    ));

  it('moves the box from one Actor to the next, whatever actions are open, and takes it off when cleared', () =>
    run(
      Effect.gen(function* () {
        const { marks, inside, toInside } = yield* devtools();
        yield* toInside({ _tag: 'Opened', address: 'App/header' });
        expect(marks).toEqual([]);
        yield* toInside({ _tag: 'Located', address: 'App/todos/a' });
        expect(markedOf(inside())).toBe('Todo · Open');
        yield* toInside({ _tag: 'Located', address: 'App/header' });
        yield* toInside({ _tag: 'Cleared' });
        expect(marks).toEqual([
          'on App/todos/a',
          'off App/todos/a',
          'on App/header',
          'off App/header',
        ]);
        expect(markedOf(inside())).toBeNull();
      }),
    ));

  it('keeps the box, and what it says, while the drawer is minimized', () =>
    run(
      Effect.gen(function* () {
        const { panel, marks, inside, toInside, tree } = yield* devtools();
        yield* toInside({ _tag: 'Located', address: 'App' });
        yield* panel({ _tag: 'Sized', size: 'min' });
        yield* SubscriptionRef.set(tree, branch('App', { state: 'Shut' }));
        yield* settle;
        expect(markedOf(inside())).toBe('App · Shut');
        expect(marks).toEqual(['on App']);
      }),
    ));

  it('takes the box off, and closes the actions, of an Actor that is gone', () =>
    run(
      Effect.gen(function* () {
        const { inside, toInside, tree } = yield* devtools();
        yield* toInside({ _tag: 'Located', address: 'App/todos/a' });
        yield* toInside({ _tag: 'Opened', address: 'App/todos/a' });
        yield* SubscriptionRef.set(tree, branch('App'));
        yield* settle;
        expect(inside().model).toMatchObject({ acting: false, marked: null });
      }),
    ));
});

describe('the tabs', () => {
  it('are Scenes, World and Inside in a FakeWorld, with Remote only in the page', () => {
    expect(tabsOf({ scenes: true, fakes: true, inline: false })).toEqual([
      'scenes',
      'world',
      'inside',
      'remote',
    ]);
    expect(tabsOf({ scenes: true, fakes: true, inline: true })).toEqual([
      'scenes',
      'world',
      'inside',
    ]);
    expect(tabsOf({ scenes: false, fakes: false, inline: true })).toEqual([
      'inside',
    ]);
  });

  it('have Scenes only when there are Scenes, and World only when there are Fakes', () => {
    expect(tabsOf({ scenes: true, fakes: false, inline: true })).toEqual([
      'scenes',
      'inside',
    ]);
    expect(tabsOf({ scenes: false, fakes: true, inline: true })).toEqual([
      'world',
      'inside',
    ]);
  });

  it('show the first one there is in place of one that is not', () => {
    const real = tabsOf({ scenes: false, fakes: false, inline: false });
    expect(shownOf('scenes', real)).toBe('inside');
    expect(shownOf('remote', real)).toBe('remote');
  });
});

describe('a control drawn from its payload', () => {
  const shaped = (
    fields: ReadonlyArray<{
      readonly name: string;
      readonly shape: Parameters<typeof inputOf>[0];
    }>,
  ) =>
    quickOf(
      inputOf({
        kind: 'struct',
        fields: fields.map(({ name, shape }) => ({
          name,
          shape,
          optional: false,
          nullable: false,
        })),
      }),
    );

  it('runs at once with no fields', () => {
    expect(shaped([])).toEqual({ kind: 'now' });
  });

  it('offers true and false for one Boolean', () => {
    expect(shaped([{ name: 'on', shape: { kind: 'boolean' } }])).toEqual({
      kind: 'pick',
      picks: [
        { label: 'true', value: { on: true } },
        { label: 'false', value: { on: false } },
      ],
    });
  });

  it('offers each option of one choice', () => {
    expect(
      shaped([
        { name: 'speed', shape: { kind: 'choice', options: ['slow', 2] } },
      ]),
    ).toEqual({
      kind: 'pick',
      picks: [
        { label: 'slow', value: { speed: 'slow' } },
        { label: '2', value: { speed: 2 } },
      ],
    });
  });

  it('asks in a form for anything else', () => {
    expect(shaped([{ name: 'to', shape: { kind: 'text' } }])).toEqual({
      kind: 'ask',
    });
    expect(
      shaped([
        { name: 'on', shape: { kind: 'boolean' } },
        { name: 'by', shape: { kind: 'number' } },
      ]),
    ).toEqual({ kind: 'ask' });
  });
});

describe('the World', () => {
  it('is not there for an app with no fakes and no Scenes', () =>
    run(
      Effect.gen(function* () {
        const real = yield* devtools({}, []);
        expect([hasFakes(real.world()), hasScenes(real.scenes())]).toEqual([
          false,
          false,
        ]);
        const fake = yield* devtools();
        expect([hasFakes(fake.world()), hasScenes(fake.scenes())]).toEqual([
          true,
          true,
        ]);
      }),
    ));

  it('shows each fake’s state as key: value lines', () =>
    run(
      Effect.gen(function* () {
        const { world } = yield* devtools();
        expect(fakesOf(world())[0]).toMatchObject({
          label: 'Clock',
          open: false,
          state: [
            { indent: 0, text: 'hour: 9' },
            { indent: 0, text: 'notes: []' },
          ],
          controls: [{ label: 'Skip an hour' }, { label: 'Break' }],
        });
      }),
    ));

  it('keeps its fakes in place while the app starts over, when there are none for a moment', () =>
    run(
      Effect.gen(function* () {
        const { toWorld, world } = yield* devtools();
        yield* toWorld({ _tag: 'Unfolded', fake: 'clock' });
        yield* toWorld({ _tag: 'Heard', fakes: [] });
        expect(fakesOf(world())).toMatchObject([{ name: 'clock', open: true }]);
      }),
    ));

  it('runs a control, and says only why one was refused', () =>
    run(
      Effect.gen(function* () {
        const { controlled, toWorld, world } = yield* devtools();
        const ran = (control: string) =>
          toWorld({ _tag: 'Ran', fake: 'clock', control, payload: {} });
        yield* ran('Break');
        expect(world().model.problem).toBe('It is broken already.');
        yield* ran('SkipAnHour');
        expect(world().model.problem).toBeNull();
        expect(controlled).toHaveLength(2);
      }),
    ));
});

describe('the Scenes', () => {
  it('play one, say where the app is, and mark a failure on its row', () =>
    run(
      Effect.gen(function* () {
        const { played, scenes, toScenes } = yield* devtools();
        const opening = () => scenesOf(scenes()).openings[0]!;
        expect(whereOf(scenes()).said).toBeNull();
        expect(opening().rows.map(({ name, depth }) => [name, depth])).toEqual([
          ['Signs in', 0],
          ['Breaks', 0],
        ]);
        yield* toScenes({ _tag: 'Played', id: 'opens' });
        expect(whereOf(scenes())).toEqual({
          said: 'At',
          name: 'Opens',
          playing: false,
        });
        expect(opening().head?.here).toBe(true);
        yield* toScenes({ _tag: 'Played', id: 'opens/breaks' });
        expect(
          opening().rows.map(({ here, reason }) => [here, reason]),
        ).toEqual([
          [false, null],
          [true, 'it never broke'],
        ]);
        expect(played).toEqual(['opens', 'opens/breaks']);
      }),
    ));

  it('say the app moved on once anything changes it or its world, and Start over plays the Scene again', () =>
    run(
      Effect.gen(function* () {
        const { fakes, history, played, scenes, toScenes } = yield* devtools();
        yield* toScenes({ _tag: 'Played', id: 'opens' });
        yield* SubscriptionRef.set(history, { ...TOLD, now: TOLD.now });
        yield* settle;
        expect(whereOf(scenes()).said).toBe('At');
        yield* SubscriptionRef.set(history, {
          ...TOLD,
          entries: [
            {
              id: 2,
              parent: 1,
              to: 'App',
              tag: 'SignedOut',
              from: { kind: 'outside', name: 'devtools' },
              at: 0,
              outcome: 'handled',
              changed: true,
            },
          ],
        });
        yield* settle;
        expect(whereOf(scenes())).toEqual({
          said: 'Moved on from',
          name: 'Opens',
          playing: false,
        });
        yield* toScenes({ _tag: 'StartedOver' });
        expect(whereOf(scenes()).said).toBe('At');
        yield* SubscriptionRef.set(fakes, [
          { ...CLOCK, value: { hour: 10, notes: [] } },
        ]);
        yield* settle;
        expect(whereOf(scenes()).said).toBe('Moved on from');
        expect(played).toEqual(['opens', 'opens']);
      }),
    ));

  it('group the Scenes of each Actor alone in a card under its name', () =>
    run(
      Effect.gen(function* () {
        const { scenes } = yield* devtools();
        expect(
          scenesOf(scenes()).actors.map(({ name, rows }) => [
            name,
            rows.map(({ name: scene, depth }) => [scene, depth]),
          ]),
        ).toEqual([
          [
            'Account',
            [
              ['Signed in', 0],
              ['Breaks', 1],
            ],
          ],
        ]);
      }),
    ));

  it('start everything over before any Scene is played', () =>
    run(
      Effect.gen(function* () {
        const { count, toScenes } = yield* devtools();
        yield* toScenes({ _tag: 'StartedOver' });
        expect(count).toEqual({ startedOver: 1 });
      }),
    ));
});
