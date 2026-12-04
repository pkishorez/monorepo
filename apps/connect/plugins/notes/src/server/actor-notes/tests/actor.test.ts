import {
  Context,
  Deferred,
  Effect,
  Exit,
  Fiber,
  Layer,
  Scope,
  Stream,
} from 'effect';
import { describe, expect, it } from 'vitest';
import { Runtime } from '@kestack/kabuki';
import { StdTableService } from '@kestack/std-toolkit/db';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { notesTable } from '../../db/index.ts';
import { Notes } from '../index.ts';

const live = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const aTable = Effect.suspend(() => Layer.build(Memory.bind(notesTable).layer));

const opened = (table: Context.Context<StdTableService<'notes'>>) =>
  Runtime.scoped(Notes, { layer: Layer.succeedContext(table) });

const notes = Effect.flatMap(aTable, opened);

const readOnlyOnce = (
  table: Context.Context<StdTableService<'notes'>>,
  read: Deferred.Deferred<void>,
): Context.Context<StdTableService<'notes'>> =>
  Context.makeUnsafe(
    new Map(
      [...table.mapUnsafe].map(([key, { contract }]) => [
        key,
        {
          contract: {
            ...contract,
            queryItems: (...asked: Array<unknown>) =>
              Effect.andThen(
                Deferred.await(read),
                contract.queryItems(...asked),
              ),
          },
        },
      ]),
    ),
  );

const unreadable = Layer.effect(
  StdTableService(notesTable.logicalName),
  Effect.map(StdTableService(notesTable.logicalName), (table) => {
    const gone = () => Effect.die(new Error('The disk is gone'));
    return {
      ...table,
      contract: {
        ...table.contract,
        getItem: gone,
        queryItems: gone,
        scanItems: gone,
      },
    };
  }),
).pipe(Layer.provide(Memory.bind(notesTable).layer));

const titles = (listed: {
  readonly notes: ReadonlyArray<{ readonly title: string }>;
}) => listed.notes.map(({ title }) => title);

describe('Notes, on its table', () => {
  it('opens on what its table already holds, as after a restart, and holds every ask until it has', () =>
    live(
      Effect.gen(function* () {
        const table = yield* aTable;
        const before = yield* Scope.make();
        const first = yield* opened(table).pipe(Scope.provide(before));
        const plan = yield* first.root.operations.create({ title: 'Plan' });
        yield* first.root.operations.pin({ id: plan.id, pinned: true });
        yield* Scope.close(before, Exit.void);

        const read = yield* Deferred.make<void>();
        const again = yield* opened(readOnlyOnce(table, read));
        expect(again.root._tag).toBe('Opening');
        const asked = yield* Effect.forkChild(again.root.operations.list());
        const written = yield* Effect.forkChild(
          again.root.operations.create({ title: 'Later' }),
        );
        yield* Effect.sleep('5 millis');
        expect(asked.pollUnsafe()).toBeUndefined();
        expect(written.pollUnsafe()).toBeUndefined();
        expect(again.root.model.turns).toHaveLength(1);
        yield* Deferred.succeed(read, undefined);
        expect((yield* Fiber.join(asked)).notes).toEqual([
          expect.objectContaining({ title: 'Plan', pinned: true }),
        ]);
        expect((yield* Fiber.join(written)).title).toBe('Later');
        expect(again.root._tag).toBe('Open');
      }),
    ));

  it('watches only once open, starting from what the table holds', () =>
    live(
      Effect.gen(function* () {
        const table = yield* aTable;
        const before = yield* Scope.make();
        const first = yield* opened(table).pipe(Scope.provide(before));
        yield* first.root.operations.create({ title: 'Kept' });
        yield* Scope.close(before, Exit.void);

        const again = yield* opened(table);
        const seen = yield* again.root.operations
          .watch()
          .pipe(Stream.take(1), Stream.runCollect);
        expect(seen.map((list) => list.map(({ title }) => title))).toEqual([
          ['Kept'],
        ]);
      }),
    ));

  it('lists pinned notes first, then the newest', () =>
    live(
      Effect.gen(function* () {
        const { root } = yield* notes;
        const plan = yield* root.operations.create({ title: 'Plan' });
        yield* Effect.sleep('2 millis');
        yield* root.operations.create({ title: 'Groceries' });
        yield* Effect.sleep('2 millis');
        yield* root.operations.create({ title: 'Ideas' });
        expect(titles(yield* root.operations.list())).toEqual([
          'Ideas',
          'Groceries',
          'Plan',
        ]);
        yield* root.operations.pin({ id: plan.id, pinned: true });
        expect(titles(yield* root.operations.list())).toEqual([
          'Plan',
          'Ideas',
          'Groceries',
        ]);
      }),
    ));

  it('trims a new title, and appends on a new line', () =>
    live(
      Effect.gen(function* () {
        const { root } = yield* notes;
        const made = yield* root.operations.create({ title: '  Log ' });
        expect(made.title).toBe('Log');
        yield* root.operations.append({ id: made.id, text: 'first' });
        const appended = yield* root.operations.append({
          id: made.id,
          text: 'second',
        });
        expect(appended).toMatchObject({ body: 'first\nsecond', version: 3 });
        expect(yield* root.operations.read({ id: made.id })).toEqual(appended);
      }),
    ));

  it('refuses a note it does not have, or one removed', () =>
    live(
      Effect.gen(function* () {
        const { root } = yield* notes;
        expect(
          (yield* Effect.flip(root.operations.read({ id: 'nope' })))._tag,
        ).toBe('NoteNotFound');
        const made = yield* root.operations.create({ title: 'Gone soon' });
        yield* root.operations.remove({ id: made.id });
        expect(
          (yield* Effect.flip(
            root.operations.pin({ id: made.id, pinned: true }),
          ))._tag,
        ).toBe('NoteNotFound');
        expect((yield* root.operations.list()).notes).toEqual([]);
      }),
    ));

  it('writes one change at a time, and an ask refused or given up passes its turn on', () =>
    live(
      Effect.gen(function* () {
        const running = yield* notes;
        const { root } = running;
        const made = yield* root.operations.create({ title: 'Race' });
        const both = yield* Effect.all(
          ['phone', 'laptop'].map((body) =>
            Effect.result(
              root.operations.save({
                id: made.id,
                title: 'Race',
                body,
                version: 1,
              }),
            ),
          ),
          { concurrency: 'unbounded' },
        );
        expect(both.map((saved) => saved._tag).sort()).toEqual([
          'Failure',
          'Success',
        ]);
        expect(running.root.model.turns).toEqual([]);

        const given = yield* Effect.forkChild(
          root.operations.create({ title: 'Never mind' }),
        );
        yield* Fiber.interrupt(given);
        yield* root.operations.create({ title: 'Next' });
        expect(running.root.model.turns).toEqual([]);
        expect(titles(yield* root.operations.list())).toContain('Next');
      }),
    ));

  it('is Failed when its table cannot be read, and says why to whoever asks', () =>
    live(
      Effect.gen(function* () {
        const runtime = yield* Runtime.scoped(Notes, { layer: unreadable });
        const asked = yield* Effect.exit(runtime.root.operations.list());
        expect(runtime.root._tag).toBe('Failed');
        expect(String(asked)).toContain('The notes could not be read');
      }),
    ));
});
