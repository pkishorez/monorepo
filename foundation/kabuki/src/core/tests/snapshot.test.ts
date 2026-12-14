import { Effect, Option, Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { Actor, Path, Runtime, Snapshot } from '../public.ts';
import type { Entry, Instance, SavedSnapshot } from '../types.ts';
import {
  applied,
  Board,
  Counter,
  line,
  run,
  scoped,
  seek,
} from './fixtures.ts';

const Shelf = Actor.define('Shelf', {
  model: Schema.Struct({ open: Schema.Boolean, title: Schema.String }),
  message: Schema.TaggedUnion({
    Opened: {},
    Closed: {},
    Retitled: { title: Schema.String },
  }),
}).build({
  init: () => ({ model: { open: false, title: '' } }),
  children: {
    counter: Actor.child(Counter, { while: ({ model }) => model.open }),
  },
  on: {
    Opened: (_, { model }) => ({ model: { ...model, open: true } }),
    Closed: (_, { model }) => ({ model: { ...model, open: false } }),
    Retitled: ({ title }, { model }) => ({ model: { ...model, title } }),
  },
});

const COUNTER = Path.check(Shelf, 'Shelf/counter')!;

const ROOT = Snapshot.init(Shelf).root.path;

const story = (
  ...sends: ReadonlyArray<
    readonly [Path, { readonly _tag: string; readonly title?: string }]
  >
): ReadonlyArray<Entry> =>
  sends.map(([to, message], n) => ({
    to,
    message,
    from: { kind: 'outside' as const },
    at: n + 1,
  }));

const after = (entries: ReadonlyArray<Entry>, index: number | null) =>
  Snapshot.replay(
    Shelf,
    Snapshot.init(Shelf),
    entries.slice(0, index === null ? 0 : index + 1),
  );

const sentTo = (
  entries: ReadonlyArray<Entry>,
  path: Path,
  to: number = entries.length - 1,
) =>
  entries
    .slice(0, to + 1)
    .flatMap((entry, index) => (entry.to === path ? [index] : []));

describe('a Snapshot', () => {
  it('is the app right after init, at Time 0, each Instance holding only its data', () => {
    const { root, at } = Snapshot.init(Shelf);
    expect(at).toBe(0);
    expect(root).toEqual({
      _tag: root.state._tag,
      path: 'Shelf',
      actor: 'Shelf',
      state: { _tag: root.state._tag },
      model: { open: false, title: '' },
      children: {},
    });
    expect(Snapshot.init(Shelf)).toBe(Snapshot.init(Shelf));
  });

  it('is changed by an entry only on its way: every other Instance stays the same object', () => {
    const play = (
      snapshot: Snapshot<typeof Shelf>,
      at: number,
      to: Path,
      message: { readonly _tag: string; readonly title?: string },
    ) =>
      applied(Shelf, snapshot, {
        to,
        message,
        from: { kind: 'outside' },
        at,
      }).snapshot;
    const first = Snapshot.init(Shelf);
    const opened = play(first, 1, ROOT, { _tag: 'Opened' });
    const bumped = play(opened, 2, COUNTER, { _tag: 'Bumped' });
    const retitled = play(bumped, 3, ROOT, { _tag: 'Retitled', title: 'mine' });
    expect([first.at, opened.at, bumped.at, retitled.at]).toEqual([0, 1, 2, 3]);
    expect(retitled.root.model).toEqual({ open: true, title: 'mine' });
    expect(Snapshot.at(first, COUNTER)).toBeUndefined();
    expect(Snapshot.at(opened, COUNTER)?.model).toEqual({ count: 0 });
    expect(Snapshot.at(bumped, COUNTER)?.model).toEqual({ count: 1 });
    expect(bumped.root).not.toBe(opened.root);
    expect(bumped.root.model).toBe(opened.root.model);
    expect(retitled.root).not.toBe(bumped.root);
    expect(Snapshot.at(retitled, COUNTER)).toBe(Snapshot.at(bumped, COUNTER));
    const quiet = play(retitled, 4, ROOT, { _tag: 'Opened' });
    expect(quiet.root).toBe(retitled.root);
    expect(quiet.at).toBe(4);
    expect(first).toEqual(Snapshot.init(Shelf));
    expect(Snapshot.at(opened, COUNTER)?.model).toEqual({ count: 0 });
  });

  it('apply says what came of an entry, and keeps the tree when nothing changed', () => {
    const first = Snapshot.init(Shelf);
    const entry = (
      message: { readonly _tag: string },
      to: Path = ROOT,
    ): Entry => ({
      to,
      message,
      from: { kind: 'outside' },
      at: 7,
    });
    const handled = applied(Shelf, first, entry({ _tag: 'Opened' }));
    expect(handled.outcome).toBe('handled');
    expect(handled.snapshot.at).toBe(7);
    expect(handled.snapshot.root.children.counter?.path).toBe(COUNTER);
    expect(first).toEqual(Snapshot.init(Shelf));
    const dropped = applied(Shelf, first, entry({ _tag: 'Bumped' }, COUNTER));
    expect(dropped.outcome).toBe('dropped');
    expect(dropped.snapshot.root).toBe(first.root);
    expect(dropped.snapshot.at).toBe(7);
    expect(dropped.commands).toEqual([]);
    expect(dropped.emitted).toEqual([]);
  });

  it('is read from a Runtime only when asked, every Instance a Message did not change the same object', () =>
    run(
      Effect.gen(function* () {
        const app = yield* scoped(Board);
        const before = app.snapshot;
        expect(app.snapshot).toBe(before);
        app.root.children.left.send({ _tag: 'Bumped' });
        const after = app.snapshot;
        expect(after).not.toBe(before);
        expect(app.snapshot).toBe(after);
        expect(after.root.children.right).toBe(before.root.children.right);
        expect(after.root.children.left).not.toBe(before.root.children.left);
        expect(app.root.children.right.snapshot()).toBe(
          before.root.children.right,
        );
      }),
    ));

  it("is refused by a Runtime in `mode: 'snapshot'` for a Send: only `apply` plays an entry", () => {
    const shown = Runtime.make(Shelf, {
      snapshot: Snapshot.init(Shelf),
      mode: 'snapshot',
    });
    expect(shown.running).toBe(false);
    expect(shown.mode).toBe('snapshot');
    expect(shown.root.send({ _tag: 'Opened' })).toBe('refused');
    expect(shown.work()).toEqual({
      instances: {},
      failures: [],
      settled: true,
    });
    expect(shown.root.try({ _tag: 'Opened' })).toMatchObject({
      _tag: 'Changes',
      model: { open: true },
    });
    expect(shown.snapshot).toBe(Snapshot.init(Shelf));
    const live = Runtime.make(Shelf);
    expect(() =>
      live.apply({
        to: ROOT,
        message: { _tag: 'Opened' },
        from: { kind: 'outside' },
        at: 0,
      }),
    ).toThrow(/mode 'snapshot' only/);
    void live.dispose();
  });
});

describe('Snapshot.replay', () => {
  it('plays a recorded log to the Snapshot the Runtime holds', () =>
    run(
      Effect.gen(function* () {
        const app = yield* Runtime.scoped(Shelf);
        const start = app.snapshot;
        const entries: Array<Entry> = [];
        app.subscribe((played) => entries.push(...played));
        app.root.send({ _tag: 'Opened' });
        app.at(COUNTER)?.send({ _tag: 'Bumped' });
        app.root.send({ _tag: 'Retitled', title: 'mine' });
        app.root.send({ _tag: 'Closed' });
        app.root.send({ _tag: 'Opened' });
        app.at(COUNTER)?.send({ _tag: 'Bumped' });
        expect(entries).toHaveLength(6);
        const replayed = Snapshot.replay(Shelf, start, entries);
        expect(replayed).toEqual(app.snapshot);
        expect(Snapshot.at(replayed, COUNTER)?.model).toEqual({ count: 1 });
        expect(Snapshot.replay(Shelf, start, [])).toBe(start);
      }),
    ));
});

describe("an Instance's story", () => {
  it('is its entries along the log, and the Snapshots after them', () => {
    const entries = story(
      [ROOT, { _tag: 'Opened' }],
      [COUNTER, { _tag: 'Bumped' }],
      [ROOT, { _tag: 'Retitled', title: 'x' }],
      [ROOT, { _tag: 'Closed' }],
      [ROOT, { _tag: 'Opened' }],
    );
    const counterAfter = (index: number | null) =>
      Snapshot.at(after(entries, index), COUNTER);
    expect(sentTo(entries, COUNTER)).toEqual([1]);
    expect(counterAfter(null)).toBeUndefined();
    expect(counterAfter(0)?.model).toEqual({ count: 0 });
    expect(counterAfter(1)?.model).toEqual({ count: 1 });
    expect(counterAfter(2)).toEqual(counterAfter(1));
    expect(counterAfter(3)).toBeUndefined();
    expect(counterAfter(4)?.model).toEqual({ count: 0 });
  });

  it('starts at the start for an Instance there since, and tells a Message that changed nothing', () => {
    const entries = story(
      [ROOT, { _tag: 'Closed' }],
      [ROOT, { _tag: 'Retitled', title: 'x' }],
    );
    expect(sentTo(entries, ROOT)).toEqual([0, 1]);
    const start = after(entries, null);
    expect(start.root).toBe(Snapshot.init(Shelf).root);
    expect(after(entries, 0).root).toBe(start.root);
    expect(after(entries, 1).root).not.toBe(start.root);
    expect(after(entries, 1).root.model.title).toBe('x');
  });

  it('is read up to any entry, as a Runtime played it', () =>
    run(
      Effect.gen(function* () {
        const app = yield* scoped(Shelf);
        app.root.send({ _tag: 'Opened' });
        app.at(COUNTER)?.send({ _tag: 'Bumped' });
        app.at(COUNTER)?.send({ _tag: 'Bumped' });
        expect(sentTo(line(app), COUNTER)).toEqual([1, 2]);
        expect(sentTo(line(app), COUNTER, 1)).toEqual([1]);
        expect(Snapshot.at(seek(app, 1), COUNTER)?.model).toEqual({
          count: 1,
        });
        expect(Snapshot.at(seek(app, 2), COUNTER)?.model).toEqual({
          count: 2,
        });
        expect(Snapshot.at(seek(app, null), COUNTER)).toBeUndefined();
        expect(sentTo(line(app), COUNTER, -1)).toEqual([]);
        expect(seek(app, 2)).toEqual(app.snapshot);
      }),
    ));
});

describe('a saved Snapshot', () => {
  const through = (saved: SavedSnapshot): SavedSnapshot =>
    JSON.parse(JSON.stringify(saved));

  const open = Snapshot.replay(
    Shelf,
    Snapshot.init(Shelf),
    story(
      [ROOT, { _tag: 'Opened' }],
      [COUNTER, { _tag: 'Bumped' }],
      [ROOT, { _tag: 'Retitled', title: 'mine' }],
    ),
  );

  it('loads again to the same Snapshot, through JSON', () => {
    const saved = Snapshot.save(Shelf, open);
    expect(through(saved)).toEqual(saved);
    expect(Object.keys(saved).sort()).toEqual(['at', 'root', 'version']);
    expect(saved.at).toBe(3);
    const loaded = Snapshot.load(Shelf, through(saved));
    expect(loaded).toEqual(open);
    expect(Snapshot.at(loaded, COUNTER)?.model).toEqual({ count: 1 });
    expect(Snapshot.save(Shelf, loaded)).toEqual(saved);
    const closed: Entry = {
      to: ROOT,
      message: { _tag: 'Closed' },
      from: { kind: 'outside' },
      at: 4,
    };
    expect(applied(Shelf, loaded, closed)).toEqual(
      applied(Shelf, open, closed),
    );
  });

  it('never changes once given: the same object for the same Snapshot', () => {
    const saved = Snapshot.save(Shelf, open);
    expect(Snapshot.save(Shelf, open)).toBe(saved);
    expect(Object.isFrozen(saved)).toBe(true);
    expect(Snapshot.save(Shelf, Snapshot.init(Shelf))).not.toBe(saved);
  });

  it('holds each value as its Schema encodes it, in every Instance', () => {
    const Note = Schema.Struct({
      at: Schema.DateFromString,
      text: Schema.OptionFromNullOr(Schema.String),
    });
    const Page = Actor.define('Page', {
      model: Schema.Struct({ note: Note }),
    }).build({
      init: () => ({
        model: { note: { at: new Date(7), text: Option.none() } },
      }),
    });
    const Diary = Actor.define('Diary', {
      model: Schema.Struct({ notes: Schema.Array(Note) }),
    }).build({
      init: () => ({
        model: { notes: [{ at: new Date(5), text: Option.some('kept') }] },
      }),
      children: { page: Actor.child(Page) },
    });
    const snapshot = Snapshot.init(Diary);
    const saved = through(Snapshot.save(Diary, snapshot));
    expect(saved.root.model).toEqual({
      notes: [{ at: new Date(5).toISOString(), text: 'kept' }],
    });
    expect((saved.root.children.page as Instance).model).toEqual({
      note: { at: new Date(7).toISOString(), text: null },
    });
    expect(Snapshot.load(Diary, saved)).toEqual(snapshot);
  });

  describe('that no longer fits the code throws when loaded, saying why', () => {
    const saved = Snapshot.save(Shelf, open);
    const fits = /the saved Snapshot no longer fits Shelf/;

    it('with a State its Actor no longer has', () => {
      const stale = {
        ...saved,
        root: { ...saved.root, _tag: 'Gone', state: { _tag: 'Gone' } },
      };
      expect(() => Snapshot.load(Shelf, stale)).toThrow(fits);
      expect(() => Snapshot.load(Shelf, stale)).toThrow(/Gone/);
    });

    it('with a `_tag` that is not its State', () => {
      const stale = { ...saved, root: { ...saved.root, _tag: 'Other' } };
      expect(() => Snapshot.load(Shelf, stale)).toThrow(fits);
      expect(() => Snapshot.load(Shelf, stale)).toThrow(
        /Shelf says it is in Other/,
      );
    });

    it('with a Model that does not match its Schema, in any Instance', () => {
      const stale = {
        ...saved,
        root: { ...saved.root, model: { open: true, title: 7 } },
      };
      expect(() => Snapshot.load(Shelf, stale)).toThrow(fits);
      const counter = saved.root.children.counter as Instance;
      const below = {
        ...saved,
        root: {
          ...saved.root,
          children: { counter: { ...counter, model: { count: 'many' } } },
        },
      };
      expect(() => Snapshot.load(Shelf, below)).toThrow(fits);
    });

    it('with a Child whose Path is not under its slot', () => {
      const counter = saved.root.children.counter as Instance;
      const elsewhere = {
        ...saved,
        root: {
          ...saved.root,
          children: { counter: { ...counter, path: 'Shelf/other' } },
        },
      };
      expect(() => Snapshot.load(Shelf, elsewhere as never)).toThrow(
        /no longer fits Shelf: Shelf has no Child "counter"/,
      );
      expect(
        Snapshot.load(Shelf, { ...saved, root: { ...saved.root } }),
      ).toEqual(open);
    });

    it('with a Child its State does not Invoke, or without one it always does', () => {
      const board = Snapshot.save(Board, Snapshot.init(Board));
      const none = { ...board, root: { ...board.root, children: {} } };
      expect(() => Snapshot.load(Board, none)).toThrow(/holds no such Child/);
      const { left } = board.root.children;
      const more = {
        ...board,
        root: {
          ...board.root,
          children: { ...board.root.children, top: left! },
        },
      };
      expect(() => Snapshot.load(Board, more)).toThrow(
        /Board has no Child "top"/,
      );
    });

    it("with another Actor's root, or none", () => {
      expect(() => Snapshot.load(Counter, saved)).toThrow(
        /the saved Snapshot no longer fits Counter/,
      );
      expect(() => Snapshot.load(Shelf, {} as SavedSnapshot)).toThrow(
        /the saved Snapshot is corrupt: it has no root/,
      );
    });

    it('with code that changed since: a Model of another shape', () => {
      const Renamed = Actor.define('Shelf', {
        model: Schema.Struct({ open: Schema.Boolean, name: Schema.String }),
      }).build({ init: () => ({ model: { open: false, name: '' } }) });
      expect(() => Snapshot.load(Renamed, saved)).toThrow(fits);
      expect(Snapshot.init(Renamed).root.model).toEqual({
        open: false,
        name: '',
      });
    });
  });
});
