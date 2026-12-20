import { Effect, Schema } from 'effect';
import { describe, expect, expectTypeOf, it } from 'vitest';
import { Actor, Path, Blueprint, Snapshot } from '../public.ts';
import type { Instance } from '../types.ts';
import { Counter, run, scoped } from './fixtures.ts';

const File = Actor.define('File', {
  message: Schema.TaggedUnion({ Opened: {} }),
}).build({ on: { Opened: () => ({}) } });

const Downloads = Actor.define('Downloads', {
  model: Schema.Struct({ ids: Schema.Array(Schema.String) }),
  message: Schema.TaggedUnion({ Set: { ids: Schema.Array(Schema.String) } }),
}).build({
  init: () => ({ model: { ids: ['3', 'a b'] } }),
  children: {
    files: Actor.child(File, { each: ({ model }) => model.ids }),
  },
  on: { Set: ({ ids }) => ({ model: { ids } }) },
});

const App = Actor.define('App', {
  state: Schema.TaggedUnion({ Outside: {}, Inside: {} }),
  message: Schema.TaggedUnion({ Entered: {}, Left: {} }),
}).build({
  init: () => ({ state: { _tag: 'Inside' } }),
  children: { counter: Actor.child(Counter) },
  states: {
    Outside: { on: { Entered: () => ({ state: { _tag: 'Inside' } }) } },
    Inside: {
      children: { downloads: Actor.child(Downloads) },
      on: { Left: () => ({ state: { _tag: 'Outside' } }) },
    },
  },
});

const paths = (instance: Instance): ReadonlyArray<string> => [
  instance.path,
  ...Object.values(instance.children).flatMap((held) =>
    (Snapshot.isMany(held) ? held : [held]).flatMap(paths),
  ),
];

describe('a Path', () => {
  it('names the State a Child is written in, and its key', () => {
    expect(paths(Snapshot.init(App).root)).toEqual([
      'App',
      'App/counter',
      'App/Inside:downloads',
      'App/Inside:downloads/files[3]',
      'App/Inside:downloads/files[a%20b]',
    ]);
  });

  it('is the same for a Child made again, which is a new Instance, and for one kept', () =>
    run(
      Effect.gen(function* () {
        const app = yield* scoped(App);
        const counter = app.root.children.counter;
        const before = app.root.children;
        if (!('downloads' in before)) throw new Error('not Inside');
        const downloads = before.downloads;
        app.root.send({ _tag: 'Left' });
        app.root.send({ _tag: 'Entered' });
        expect(paths(app.snapshot.root)).toEqual([
          'App',
          'App/counter',
          'App/Inside:downloads',
          'App/Inside:downloads/files[3]',
          'App/Inside:downloads/files[a%20b]',
        ]);
        expect(app.root.children.counter).toBe(counter);
        const after = app.root.children;
        if (!('downloads' in after)) throw new Error('not Inside');
        const again = after.downloads;
        expect(app.at(Path.check(App, 'App/Inside:downloads')!)).toBe(again);
        expect(again).not.toBe(downloads);
        expect(again.path).toBe(downloads.path);
        expect(downloads.stopped).toBe(true);
        expect(downloads.send({ _tag: 'Set', ids: [] })).toBe('refused');

        const [, ab] = again.children.files;
        again.send({ _tag: 'Set', ids: ['3'] });
        again.send({ _tag: 'Set', ids: ['3', 'a b'] });
        expect(paths(app.snapshot.root).slice(3)).toEqual([
          'App/Inside:downloads/files[3]',
          'App/Inside:downloads/files[a%20b]',
        ]);
        expect(ab!.stopped).toBe(true);
        expect(again.children.files[1]).not.toBe(ab);
      }),
    ));
});

describe('Path', () => {
  const file = Path.check(App, 'App/Inside:downloads/files[a%20b]')!;

  it('parses into the root and one segment per Child, its key decoded', () => {
    expect(Path.parse(file)).toEqual({
      root: 'App',
      path: [
        { state: 'Inside', slot: 'downloads' },
        { slot: 'files', key: 'a b' },
      ],
    });
    expect(Path.parse(Path.check(App, 'App')!)).toEqual({
      root: 'App',
      path: [],
    });
  });

  it('gives its parent, and none for the root', () => {
    expect(Path.parent(file)).toBe('App/Inside:downloads');
    expect(Path.parent(Path.parent(file)!)).toBe('App');
    expect(Path.parent(Path.check(App, 'App')!)).toBeUndefined();
  });

  it('gives its place in the Blueprint, which finds the Child’s', () => {
    expect(Path.place(file)).toBe('App/Inside:downloads/files');
    expect(Path.place(Path.check(App, 'App/counter')!)).toBe('App/counter');
    expect(Blueprint.at(App.blueprint, Path.place(file))?.name).toBe('File');
  });

  it('tells what is within another', () => {
    const downloads = Path.parent(file)!;
    expect(Path.within(downloads, file)).toBe(true);
    expect(Path.within(downloads, downloads)).toBe(true);
    expect(Path.within(file, downloads)).toBe(false);
    expect(
      Path.within(
        Path.check(App, 'App/Inside:downloads/files[1]')!,
        Path.check(App, 'App/Inside:downloads/files[12]')!,
      ),
    ).toBe(false);
  });

  it('checks text against the Blueprint: every slot where it is written, a key exactly when it is held under one', () => {
    expect(Path.check(App, 'App')).toBe('App');
    expect(Path.check(App, 'App/counter')).toBe('App/counter');
    expect(Path.check(App, 'App/Inside:downloads/files[x]')).toBe(
      'App/Inside:downloads/files[x]',
    );
    expect(Path.check(App, 'Other/counter')).toBeUndefined();
    expect(Path.check(App, 'Application')).toBeUndefined();
    expect(Path.check(App, 'App/Inside:counter')).toBeUndefined();
    expect(Path.check(App, 'App/downloads')).toBeUndefined();
    expect(Path.check(App, 'App/Outside:downloads')).toBeUndefined();
    expect(Path.check(App, 'App/counter[a]')).toBeUndefined();
    expect(Path.check(App, 'App/Inside:downloads/files')).toBeUndefined();
    expect(Path.check(App, 'App/counter#1')).toBeUndefined();
    expect(Path.check(App, 'App/counter/')).toBeUndefined();
  });

  it('reads a root whose name holds a `/` through `check`, which knows the root', () => {
    const Named = Actor.define('app/Counter', {}).build({
      children: { counter: Actor.child(Counter) },
    });
    expect(Path.check(Named, 'app/Counter/counter')).toBe(
      'app/Counter/counter',
    );
    expect(Snapshot.init(Named).root.children.counter.path).toBe(
      'app/Counter/counter',
    );
  });
});

describe('Sending to a Path', () => {
  it('is typed by the Actor a Path taken from a Snapshot carries', () =>
    run(
      Effect.gen(function* () {
        const app = yield* scoped(App);
        const root = app.snapshot.root.path;
        expectTypeOf(root).toEqualTypeOf<Path<typeof App>>();
        expect(app.at(root)!.send({ _tag: 'Left' })).toBe('handled');
        // @ts-expect-error not one of App's Messages
        expect(app.at(root)!.send({ _tag: 'Opened' })).toBe('refused');
        // @ts-expect-error a string is not a Path: it goes through `Path.check`
        expect(app.at('App')!.send({ _tag: 'Left' })).toBe('ignored');
        const counter = Path.check(App, 'App/counter')!;
        expect(app.at(counter)!.send({ _tag: 'Bumped' })).toBe('handled');
      }),
    ));
});

describe('a key', () => {
  const keys = [
    '%',
    'a%zz',
    '\uD800',
    'x\uDC00y',
    '\uDBFF\uDFFF',
    '%u0041',
    '[/:]',
  ];

  it('of any string round-trips through its Path, and the Runtime finds it there', () =>
    run(
      Effect.gen(function* () {
        const app = yield* scoped(App);
        const inside = app.root.children;
        if (!('downloads' in inside)) throw new Error('not Inside');
        expect(inside.downloads.send({ _tag: 'Set', ids: keys })).toBe(
          'handled',
        );
        const files = inside.downloads.children.files;
        expect(files.map((file) => file.key)).toEqual(keys);
        for (const file of files) {
          const path = Path.check(App, file.path)!;
          expect(path).toBe(file.path);
          expect(Path.parse(path).path.at(-1)).toEqual({
            slot: 'files',
            key: file.key,
          });
          expect(app.at(path)).toBe(file);
        }
      }),
    ));

  it('is written as `encodeURIComponent` writes it when it is well formed, as saved Paths are', () =>
    run(
      Effect.gen(function* () {
        const app = yield* scoped(App);
        const inside = app.root.children;
        if (!('downloads' in inside)) throw new Error('not Inside');
        const ordinary = ['3', 'a b', '%', 'é', '😀', "it's", '[/:]'];
        inside.downloads.send({ _tag: 'Set', ids: ordinary });
        expect(inside.downloads.children.files.map(({ path }) => path)).toEqual(
          ordinary.map(
            (key) => `App/Inside:downloads/files[${encodeURIComponent(key)}]`,
          ),
        );
      }),
    ));
});
