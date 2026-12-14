import { Deferred, Effect, Layer, type Scope } from 'effect';
import { describe, expect, it } from 'vitest';
import { Runtime } from '@kestack/kabuki';
import type { CatalogItem, Entry } from '../../../actions.ts';
import { Journal } from '../../services/journal/contract/index.ts';
import { Studio, StudioFailed } from '../../services/studio/contract/index.ts';
import { Director } from '../index.ts';

const request = {
  topic: 'Effect TS',
  agent: 'claude',
  model: '',
  voice: 'kokoro',
} as const;

const live = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const opened = (
  produce: (job: CatalogItem) => Effect.Effect<void, StudioFailed>,
  rows: ReadonlyArray<CatalogItem> = [],
  save?: (
    row: CatalogItem,
    write: 'insert' | 'update' | 'none',
  ) => Effect.Effect<void, StudioFailed>,
) =>
  Effect.gen(function* () {
    const saved: Array<CatalogItem> = [];
    const runtime = yield* Runtime.scoped(Director, {
      layer: Layer.merge(
        Layer.succeed(Studio, {
          load: Effect.succeed(rows),
          save: save ?? ((row) => Effect.sync(() => void saved.push(row))),
          setup: Effect.void,
          produce: (job) => produce(job),
          said: () => Effect.void,
        }),
        Layer.succeed(Journal, {
          load: Effect.succeed([]),
          save: () => Effect.void,
        }),
      ),
    });
    yield* runtime.root.until((director) => director._tag === 'Open');
    return { director: runtime.root, saved };
  });

const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;

describe('the Director', () => {
  it('fails a Course whose render dies, and gives the next one its turn', () =>
    live(
      Effect.gen(function* () {
        let made = 0;
        const { director } = yield* opened(() =>
          made++ === 0
            ? Effect.die(new Error('The renderer broke'))
            : Effect.void,
        );
        yield* director.operations.create({ id: id(1), request });
        yield* director.operations.create({ id: id(2), request });
        const after = yield* director.until(
          (now) =>
            now.children.courses.every(
              (course) => course._tag === 'Failed' || course._tag === 'Ready',
            ) && now.children.courses.length === 2,
        );
        expect(
          after.children.courses.map((course) => [course.key, course._tag]),
        ).toEqual([
          [id(2), 'Ready'],
          [id(1), 'Failed'],
        ]);
        expect(after.model.turn).toBeNull();
      }),
    ));

  it('queues a failed Course once when two retries come at once', () =>
    live(
      Effect.gen(function* () {
        const held = yield* Deferred.make<void>();
        let tries = 0;
        const { director } = yield* opened(() =>
          tries++ === 0
            ? Effect.fail(new StudioFailed({ why: 'No' }))
            : Deferred.await(held),
        );
        yield* director.operations.create({ id: id(1), request });
        const course = director.child('courses', id(1))!;
        yield* course.until((now) => now._tag === 'Failed');
        yield* Effect.all(
          [course.operations.retry({}), course.operations.retry({})],
          { concurrency: 'unbounded' },
        );
        expect(director.model.waiting).toEqual([
          { id: id(1), at: course.model.row.createdAt },
        ]);
        yield* Deferred.succeed(held, undefined);
        yield* course.until((now) => now._tag === 'Ready');
        expect(tries).toBe(2);
      }),
    ));

  it('creates one Course when one id is asked for twice at once', () =>
    live(
      Effect.gen(function* () {
        const { director, saved } = yield* opened(() => Effect.never);
        yield* Effect.all(
          [
            director.operations.create({ id: id(1), request }),
            director.operations.create({ id: id(1), request }),
          ],
          { concurrency: 'unbounded' },
        );
        expect(director.children.courses).toHaveLength(1);
        yield* Effect.sleep('5 millis');
        expect(saved.filter((row) => row.state === 'queued')).toHaveLength(1);
      }),
    ));

  it('queues again a Course left working, and never keeps the crashed row', () =>
    live(
      Effect.gen(function* () {
        const left: CatalogItem = {
          ...request,
          id: id(3),
          createdAt: 1,
          state: 'working',
          progress: 'Narrating and rendering lesson 1 of 1',
          sources: [],
          watched: [],
          lessons: [],
        };
        const { director, saved } = yield* opened(() => Effect.never, [left]);
        const course = director.child('courses', id(3))!;
        expect(course._tag).toBe('Planning');
        yield* Effect.sleep('5 millis');
        expect(saved.length).toBeGreaterThan(0);
        expect(saved.at(-1)?.progress).not.toBe(left.progress);
      }),
    ));

  it('keeps every change after one failed save, the first insert too', () =>
    live(
      Effect.gen(function* () {
        const writes: Array<string> = [];
        const ready = yield* Deferred.make<void>();
        let tries = 0;
        const { director } = yield* opened(
          () => Effect.void,
          [],
          (row, write) =>
            tries++ === 0
              ? Effect.fail(new StudioFailed({ why: 'database is locked' }))
              : Effect.sync(() => {
                  writes.push(write);
                  if (row.state === 'ready')
                    Deferred.doneUnsafe(ready, Effect.void);
                }),
        );
        yield* director.operations.create({ id: id(1), request });
        yield* Deferred.await(ready).pipe(Effect.timeout('5 seconds'));
        expect(writes[0]).toBe('insert');
      }),
    ));

  it('keeps the journal it was given, and writes each note once, then its changes', () =>
    live(
      Effect.gen(function* () {
        const entry = (detail: string, at: number): Entry => ({
          id: 'one:0',
          course: 'one',
          run: 'viewer',
          at,
          lesson: 0,
          kind: 'position',
          title: 'Lesson',
          detail,
        });
        const earlier: Entry = { ...entry('3', 1), id: 'earlier' };
        const writes: Array<string> = [];
        const first = yield* Deferred.make<void>();
        const both = yield* Deferred.make<void>();
        const runtime = yield* Runtime.scoped(Director, {
          layer: Layer.merge(
            Layer.succeed(Studio, {
              load: Effect.succeed([]),
              save: () => Effect.void,
              setup: Effect.void,
              produce: () => Effect.void,
              said: () => Effect.void,
            }),
            Layer.succeed(Journal, {
              load: Effect.succeed([earlier]),
              save: (saved, write) =>
                Effect.sync(() => {
                  writes.push(write + ' ' + saved.detail);
                  Deferred.doneUnsafe(
                    writes.length === 1 ? first : both,
                    Effect.void,
                  );
                  Deferred.doneUnsafe(both, Effect.void);
                }),
            }),
          ),
        });
        const director = runtime.root;
        yield* director.until((now) => now._tag === 'Open');
        yield* director.operations.note({ entry: entry('10', 2) });
        yield* Deferred.await(first).pipe(Effect.timeout('5 seconds'));
        yield* director.operations.note({ entry: entry('20', 3) });
        yield* Deferred.await(both).pipe(Effect.timeout('5 seconds'));
        expect(writes).toEqual(['insert 10', 'update 20']);
        expect(
          (yield* director.until(() => true)).model.entries.map(
            ({ id, detail }) => id + ' ' + detail,
          ),
        ).toEqual(['earlier 3', 'one:0 20']);
      }),
    ));
});
