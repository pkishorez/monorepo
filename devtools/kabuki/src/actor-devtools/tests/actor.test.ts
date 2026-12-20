import { Effect, SubscriptionRef } from 'effect';
import { describe, expect, it } from 'vitest';
import { markedOf } from '../children/actor-outline/index.ts';
import {
  actionsOf,
  headingOf,
  rowsOf,
} from '../children/actor-outline/shared/index.ts';
import {
  fakesOf,
  hasWorld,
  playingOf,
  scenesOf,
} from '../children/actor-world/shared/index.ts';
import { TREE, branch, devtools, run, settle } from './session.ts';

describe('the drawer', () => {
  it('keeps its size and tab each time one changes', () =>
    run(
      Effect.gen(function* () {
        const { app, drawer, kept } = yield* devtools();
        yield* drawer({ _tag: 'Sized', size: 'full' });
        yield* drawer({ _tag: 'Switched', tab: 'world' });
        yield* drawer({ _tag: 'Toggled' });
        expect(app.root.model.size).toBe('min');
        yield* drawer({ _tag: 'Toggled' });
        expect(kept).toEqual([
          { size: 'full', tab: 'outline' },
          { size: 'full', tab: 'world' },
          { size: 'min', tab: 'world' },
          { size: 'half', tab: 'world' },
        ]);
      }),
    ));

  it('asks nothing of the app while it is minimized, until it is opened', () =>
    run(
      Effect.gen(function* () {
        const { drawer, outline } = yield* devtools({ size: 'min' });
        expect(outline().model.root).toBeNull();
        yield* drawer({ _tag: 'Sized', size: 'half' });
        expect(outline().model.root).toEqual(TREE);
      }),
    ));

  it('gives up half the screen to show where an Actor is', () =>
    run(
      Effect.gen(function* () {
        const { app, toOutline } = yield* devtools({ size: 'full' });
        yield* toOutline({ _tag: 'Located', address: 'App/header' });
        expect(app.root.model.size).toBe('half');
      }),
    ));
});

describe('the outline', () => {
  it('opens what one Actor can do, and closes it', () =>
    run(
      Effect.gen(function* () {
        const { outline, toOutline } = yield* devtools();
        expect(outline().model.acting).toBe(false);
        expect(actionsOf(outline())).toBeNull();
        yield* toOutline({ _tag: 'Opened', address: 'App' });
        expect(headingOf(outline())).toEqual({
          name: 'App',
          note: 'Open',
          tone: null,
          under: 5,
        });
        expect(
          actionsOf(outline())?.map(({ id, label, can }) => [id, label, can]),
        ).toEqual([
          ['SignedOut', 'Signed out', true],
          ['Renamed', 'Rename', false],
        ]);
        yield* toOutline({ _tag: 'Closed' });
        expect(outline().model.acting).toBe(false);
      }),
    ));

  it('counts the actions of the Actors under one only while it is closed', () =>
    run(
      Effect.gen(function* () {
        const { outline, toOutline } = yield* devtools();
        const counts = () => rowsOf(outline())[0]?.actions;
        expect(counts()).toEqual({ can: 1, all: 2, under: 0 });
        yield* toOutline({ _tag: 'Turned', id: 'App' });
        expect(rowsOf(outline())).toHaveLength(1);
        expect(counts()).toEqual({ can: 1, all: 2, under: 5 });
      }),
    ));

  it('folds a long list into one line, opened with a tap', () =>
    run(
      Effect.gen(function* () {
        const { outline, toOutline } = yield* devtools();
        const lines = () =>
          rowsOf(outline()).map(({ name, note, guides, last }) => [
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
        yield* toOutline({ _tag: 'Turned', id: 'App#todos' });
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
        const { sent, toOutline } = yield* devtools();
        yield* toOutline({ _tag: 'Opened', address: 'App/header' });
        yield* toOutline({ _tag: 'Ran', message: { _tag: 'SignedOut' } });
        expect(sent).toEqual([
          { to: 'App/header', message: { _tag: 'SignedOut' } },
        ]);
      }),
    ));

  it('moves the box from one Actor to the next, whatever actions are open, and takes it off when cleared', () =>
    run(
      Effect.gen(function* () {
        const { marks, outline, toOutline } = yield* devtools();
        yield* toOutline({ _tag: 'Opened', address: 'App/header' });
        expect(marks).toEqual([]);
        yield* toOutline({ _tag: 'Located', address: 'App/todos/a' });
        expect(markedOf(outline())).toBe('Todo · Open');
        yield* toOutline({ _tag: 'Located', address: 'App/header' });
        yield* toOutline({ _tag: 'Cleared' });
        expect(marks).toEqual([
          'on App/todos/a',
          'off App/todos/a',
          'on App/header',
          'off App/header',
        ]);
        expect(markedOf(outline())).toBeNull();
      }),
    ));

  it('keeps the box, and what it says, while the drawer is minimized', () =>
    run(
      Effect.gen(function* () {
        const { drawer, marks, outline, toOutline, tree } = yield* devtools();
        yield* toOutline({ _tag: 'Located', address: 'App' });
        yield* drawer({ _tag: 'Sized', size: 'min' });
        yield* SubscriptionRef.set(tree, branch('App', { state: 'Shut' }));
        yield* settle;
        expect(markedOf(outline())).toBe('App · Shut');
        expect(marks).toEqual(['on App']);
      }),
    ));

  it('takes the box off, and closes the actions, of an Actor that is gone', () =>
    run(
      Effect.gen(function* () {
        const { outline, toOutline, tree } = yield* devtools();
        yield* toOutline({ _tag: 'Located', address: 'App/todos/a' });
        yield* toOutline({ _tag: 'Opened', address: 'App/todos/a' });
        yield* SubscriptionRef.set(tree, branch('App'));
        yield* settle;
        expect(outline().model).toMatchObject({ acting: false, marked: null });
      }),
    ));
});

describe('the fake world', () => {
  it('is not there for an app with no fakes and no Scenes', () =>
    run(
      Effect.gen(function* () {
        const real = yield* devtools({}, []);
        expect(hasWorld(real.world())).toBe(false);
        const fake = yield* devtools();
        expect(hasWorld(fake.world())).toBe(true);
      }),
    ));

  it('says which fakes are not as they started', () =>
    run(
      Effect.gen(function* () {
        const { world } = yield* devtools();
        expect(fakesOf(world())[0]).toMatchObject({
          label: 'Clock',
          changed: true,
          open: false,
          fields: [
            ['hour', '9'],
            ['notes', 'none'],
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

  it('runs a Scene, leaves the list as it was, and marks how it went', () =>
    run(
      Effect.gen(function* () {
        const { played, toWorld, world } = yield* devtools();
        const app = () => scenesOf(world()).app;
        expect(app().map(({ name }) => name)).toEqual(['Opens']);
        yield* toWorld({ _tag: 'Jumped', id: 'opens' });
        expect(playingOf(world())).toBe('✓ Opens');
        expect(
          app().map(({ name, open, played: here, ok }) => [
            name,
            open,
            here,
            ok,
          ]),
        ).toEqual([['Opens', false, true, true]]);
        yield* toWorld({ _tag: 'Turned', id: 'opens' });
        expect(app().map(({ name }) => name)).toEqual([
          'Opens',
          'Signs in',
          'Breaks',
        ]);
        yield* toWorld({ _tag: 'Jumped', id: 'opens/breaks' });
        expect(world().model.problem).toBeNull();
        expect(playingOf(world())).toBe('✗ Breaks');
        expect(app().map(({ name, ok, reason }) => [name, ok, reason])).toEqual(
          [
            ['Opens', true, null],
            ['Signs in', null, null],
            ['Breaks', false, 'it never broke'],
          ],
        );
        expect(played).toEqual(['opens', 'opens/breaks']);
      }),
    ));

  it('groups the Scenes of each Actor alone under its name, after the app’s', () =>
    run(
      Effect.gen(function* () {
        const { toWorld, world } = yield* devtools();
        const actors = () =>
          scenesOf(world()).actors.map(({ actor, scenes }) => [
            actor,
            scenes.map(({ name, ok, reason }) => [name, ok, reason]),
          ]);
        expect(actors()).toEqual([['Account', [['Signed in', null, null]]]]);
        yield* toWorld({ _tag: 'Turned', id: 'Account:signed-in' });
        yield* toWorld({ _tag: 'Jumped', id: 'Account:signed-in/breaks' });
        expect(actors()).toEqual([
          [
            'Account',
            [
              ['Signed in', null, null],
              ['Breaks', false, 'it never broke'],
            ],
          ],
        ]);
      }),
    ));

  it('starts everything over', () =>
    run(
      Effect.gen(function* () {
        const { count, toWorld } = yield* devtools();
        yield* toWorld({ _tag: 'StartedOver' });
        expect(count).toEqual({ startedOver: 1 });
      }),
    ));
});
