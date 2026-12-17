import { Effect, Exit, Fiber, Queue, Schema, Stream } from 'effect';
import { TestClock } from 'effect/testing';
import { describe, expect, it, vi } from 'vitest';
import { Actor, Runtime, Snapshot } from '../public.ts';
import type { Entry } from '../types.ts';
import {
  Counter,
  line,
  logOf,
  run,
  scoped,
  settle,
  timed,
} from './fixtures.ts';

const count = (snapshot: Snapshot) =>
  (snapshot.root.model as { readonly count: number }).count;

const Renamed = Actor.define('Counter', {
  model: Schema.Struct({ total: Schema.Number }),
  message: Schema.TaggedUnion({ Bumped: {} }),
}).build({
  init: () => ({ model: { total: 0 } }),
  on: { Bumped: (_, { model }) => ({ model: { total: model.total + 1 } }) },
});

const Quiet = Actor.define('Counter', {
  model: Schema.Struct({ count: Schema.Number }),
  message: Schema.TaggedUnion({ Reset: {} }),
}).build({
  init: () => ({ model: { count: 0 } }),
  on: { Reset: () => ({ model: { count: 0 } }) },
});

const bumped = (n: number) =>
  run(
    Effect.gen(function* () {
      const app = yield* scoped(Counter);
      for (let i = 0; i < n; i++) app.root.send({ _tag: 'Bumped' });
      return {
        start: Snapshot.save(Counter, logOf(app).start),
        saved: Snapshot.save(Counter, app.snapshot),
        entries: line(app),
      };
    }),
  );

describe('runtime.changes', () => {
  it('gives the Snapshot now, then once the Mailbox is empty', () =>
    run(
      Effect.gen(function* () {
        const app = yield* scoped(Counter);
        const seen: Array<number> = [];
        const changes = yield* app.changes;
        yield* Queue.take(changes).pipe(
          Effect.map((snapshot) => seen.push(count(snapshot))),
          Effect.forever,
          Effect.forkScoped,
        );
        yield* settle;
        app.root.send({ _tag: 'Bumped' });
        yield* settle;
        expect(seen).toEqual([0, 1]);
      }),
    ));

  it('saves the Snapshot as it changes, a slow reader getting only the latest', () =>
    run(
      Effect.gen(function* () {
        const app = yield* Runtime.scoped(Counter, { running: false });
        void app.start();
        const seen: Array<ReturnType<typeof Snapshot.save>> = [];
        const reading = yield* Stream.unwrap(
          Effect.map(app.changes, Stream.fromQueue),
        ).pipe(
          Stream.map((snapshot) => Snapshot.save(Counter, snapshot)),
          Stream.runForEach((saved) => Effect.sync(() => seen.push(saved))),
          Effect.forkScoped,
        );
        yield* settle;
        for (let i = 0; i < 5; i++) app.root.send({ _tag: 'Bumped' });
        yield* settle;
        yield* Fiber.interrupt(reading);
        expect(
          seen.map((saved) => count(Snapshot.load(Counter, saved))),
        ).toEqual([0, 5]);
        expect(Snapshot.load(Counter, seen.at(-1)!)).toEqual(app.snapshot);
      }),
    ));

  it('stops listening, and shuts its Queue down, when its Scope closes', () =>
    run(
      Effect.gen(function* () {
        const app = yield* scoped(Counter);
        const changes = yield* Effect.scoped(app.changes);
        app.root.send({ _tag: 'Bumped' });
        expect(yield* Queue.size(changes)).toBe(0);
        expect(
          Exit.hasInterrupts(yield* Effect.exit(Queue.take(changes))),
        ).toBe(true);
      }),
    ));
});

describe('an app saved as it changes', () => {
  it('carries on after its process starts over, its Workers started again', async () => {
    let disk: string | undefined;
    const Ticking = Actor.define('Ticking', {
      model: Schema.Struct({ ticks: Schema.Number, on: Schema.Boolean }),
      message: Schema.TaggedUnion({ Started: {}, Ticked: {} }),
    }).build({
      init: () => ({ model: { ticks: 0, on: false } }),
      on: {
        Started: (_, { model }) => ({ model: { ...model, on: true } }),
        Ticked: (_, { model }) => ({
          model: { ...model, ticks: model.ticks + 1 },
        }),
      },
      workers: {
        tick: {
          while: ({ model }) => model.on,
          run: (self) =>
            Effect.forever(
              Effect.sleep('1 second').pipe(
                Effect.andThen(self.send({ _tag: 'Ticked' })),
              ),
            ),
        },
      },
    });

    const boot = Effect.gen(function* () {
      const loaded =
        disk === undefined
          ? undefined
          : Snapshot.load(Ticking, JSON.parse(disk));
      const app = yield* Runtime.scoped(Ticking, {
        ...(loaded ? { snapshot: loaded } : {}),
        running: false,
      });
      void app.start();
      const write = (snapshot: Snapshot<typeof Ticking>) =>
        Effect.sync(() => {
          disk = JSON.stringify(Snapshot.save(Ticking, snapshot));
        });
      yield* Stream.unwrap(Effect.map(app.changes, Stream.fromQueue)).pipe(
        Stream.debounce('100 millis'),
        Stream.runForEach(write),
        Effect.forkScoped,
      );
      yield* Effect.addFinalizer(() => write(app.snapshot));
      return app;
    });

    await timed(
      Effect.gen(function* () {
        const app = yield* boot;
        app.root.send({ _tag: 'Started' });
        yield* TestClock.adjust('2500 millis');
        expect(app.root.model.ticks).toBe(2);
      }),
    );
    expect(JSON.parse(disk!)).toMatchObject({
      root: { model: { ticks: 2, on: true } },
      at: 2000,
    });

    await timed(
      Effect.gen(function* () {
        const app = yield* boot;
        const ticking = app.root;
        expect(app.now()).toBe(2000);
        expect(ticking.model).toEqual({ ticks: 2, on: true });
        expect(ticking.workers).toMatchObject([
          { name: 'tick', key: '', status: 'running' },
        ]);
        yield* TestClock.adjust('1 second');
        expect(ticking.model.ticks).toBe(3);
      }),
    );
  });
});

describe('a saved Snapshot or log that no longer fits the code', () => {
  it('throws when the saved Snapshot no longer fits', async () => {
    const { saved, start } = await bumped(3);
    expect(saved.root.model).toEqual({ count: 3 });
    const fits = /the saved Snapshot no longer fits Counter/;
    expect(() => Snapshot.load(Renamed, saved)).toThrow(fits);
    expect(() => Snapshot.load(Renamed, start)).toThrow(fits);
  });

  it('warns of a Message that no longer fits, once, and skips it', async () => {
    const { start, entries } = await bumped(2);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const loaded = Snapshot.load(Quiet, start);
    expect(warn).not.toHaveBeenCalled();
    expect(Snapshot.replay(Quiet, loaded, entries).root.model).toEqual({
      count: 0,
    });
    expect(warn).toHaveBeenCalledTimes(2);
    expect(warn.mock.calls[0]![0]).toContain(
      'Replay diverged at entry 0, Bumped for Counter',
    );
    expect(
      Snapshot.replay(Quiet, loaded, entries.slice(0, 1)).root.model,
    ).toEqual({
      count: 0,
    });
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });

  it('drops a Message to an Instance the code no longer makes, as a live Runtime does', async () => {
    const define = () =>
      Actor.define('Parent', {
        model: Schema.Struct({ open: Schema.Boolean }),
        message: Schema.TaggedUnion({ Opened: {} }),
      });
    const Parent = define().build({
      init: () => ({ model: { open: false } }),
      children: {
        child: Actor.child(Counter, { while: ({ model }) => model.open }),
      },
      on: { Opened: () => ({ model: { open: true } }) },
    });
    const Childless = define().build({
      init: () => ({ model: { open: false } }),
      on: { Opened: () => ({ model: { open: true } }) },
    });
    const { start, entries, snapshot } = await run(
      Effect.gen(function* () {
        const app = yield* scoped(Parent);
        app.root.send({ _tag: 'Opened' });
        const child = app.root.children.child!;
        expect(child.path).toBe('Parent/child');
        child.send({ _tag: 'Bumped' });
        return {
          start: Snapshot.save(Parent, logOf(app).start),
          entries: line(app) as ReadonlyArray<Entry>,
          snapshot: app.snapshot,
        };
      }),
    );
    expect(entries.map((entry) => entry.to)).toEqual([
      'Parent',
      'Parent/child',
    ]);
    expect(
      Snapshot.replay(Parent, Snapshot.load(Parent, start), entries),
    ).toEqual(snapshot);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const childless = Runtime.make(Childless, {
      snapshot: Snapshot.load(Childless, start),
      mode: 'snapshot',
    });
    expect(entries.map((entry) => childless.apply(entry).outcome)).toEqual([
      'handled',
      'dropped',
    ]);
    expect(childless.snapshot.root.model).toEqual({ open: true });
    expect(
      Snapshot.replay(Childless, Snapshot.load(Childless, start), entries),
    ).toEqual(childless.snapshot);
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it("loads and replays one whose root's name holds a `/`", async () => {
    const Named = Actor.define('app/Counter', {
      model: Schema.Struct({ count: Schema.Number }),
      message: Schema.TaggedUnion({ Bumped: {} }),
    }).build({
      init: () => ({ model: { count: 0 } }),
      on: {
        Bumped: (_, { model }) => ({ model: { count: model.count + 1 } }),
      },
    });
    const { start, entries } = await run(
      Effect.gen(function* () {
        const app = yield* scoped(Named);
        expect(app.snapshot.root.path).toBe('app/Counter');
        app.root.send({ _tag: 'Bumped' });
        return {
          start: Snapshot.save(Named, logOf(app).start),
          entries: line(app),
        };
      }),
    );
    expect(
      count(Snapshot.replay(Named, Snapshot.load(Named, start), entries)),
    ).toBe(1);
  });

  it('loads and replays one that still fits', async () => {
    const { start, saved, entries } = await bumped(3);
    expect(count(Snapshot.load(Counter, saved))).toBe(3);
    expect(
      count(Snapshot.replay(Counter, Snapshot.load(Counter, start), entries)),
    ).toBe(3);
  });
});
