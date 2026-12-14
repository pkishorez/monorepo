import { Deferred, Effect, Fiber, Layer, References, type Scope } from 'effect';
import { describe, expect, it } from 'vitest';
import { Runtime } from '@kestack/kabuki';
import type { Notes } from '../../../actions.ts';
import {
  type Asked,
  type Fetching,
  type Row,
  Shelf,
  ShelfFailed,
  type Trimming,
} from '../../services/shelf/contract/index.ts';
import { leftTrimming, newVideo } from '../../services/shelf/fake/index.ts';
import { trimming } from '../children/actor-item/logic/index.ts';
import { Items } from '../index.ts';

const transcript = (version: 'original' | 'trimmed') => ({
  id: 'one',
  version,
  ready: false,
  why: null,
  language: null,
  lines: [],
});

const NOTES: Notes = {
  summary: {
    id: 'one',
    ready: false,
    why: null,
    overview: '',
    points: [],
    chapters: [],
  },
  original: transcript('original'),
  trimmed: transcript('trimmed'),
  cuts: { id: 'one', ready: false, cuts: [] },
  text: { id: 'one', ready: false, why: null, blocks: [] },
};

const live = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const unread = {
  drafted: (): Row => {
    throw new Error('nothing is saved here');
  },
  shown: (row: Row) => ({ ...row, fileUrl: null, trimmedUrl: null }),
  transcript: () => Effect.die(new Error('nothing is read here')),
  summary: () => Effect.die(new Error('nothing is read here')),
  cuts: () => Effect.die(new Error('nothing is read here')),
  text: () => Effect.die(new Error('nothing is read here')),
  sharedUrl: (id: string) => id,
} as const;

interface Opened {
  readonly fetch?: (row: Row, told: Fetching) => Effect.Effect<void>;
  readonly arrange?: (row: Row, asked: Asked) => Effect.Effect<Row>;
  readonly trim?: (row: Row, told: Trimming) => Effect.Effect<void>;
  readonly keep?: (
    row: Row,
    write: 'insert' | 'update',
  ) => Effect.Effect<void, ShelfFailed>;
  readonly forget?: (id: string) => Effect.Effect<void, ShelfFailed>;
  readonly share?: (id: string, notes: Notes) => Effect.Effect<void>;
}

const opened = ({ fetch, arrange, trim, keep, forget, share }: Opened) =>
  Effect.gen(function* () {
    const kept: Array<Row> = [];
    const forgotten: Array<string> = [];
    const runtime = yield* Runtime.scoped(Items, {
      layer: Layer.succeed(Shelf, {
        load: Effect.succeed([]),
        keep: keep ?? ((row) => Effect.sync(() => void kept.push(row))),
        forget: forget ?? ((id) => Effect.sync(() => void forgotten.push(id))),
        share: share ?? (() => Effect.void),
        missing: Effect.succeed([]),
        install: () => '',
        said: () => Effect.void,
        fetch:
          fetch ??
          ((row, told) =>
            told.downloaded({
              file: `items/${row.id}/video.mp4`,
              size: 1,
              readyAt: 2,
            })),
        read: () => Effect.void,
        trim: trim ?? (() => Effect.never),
        arrange: arrange ?? ((row) => Effect.succeed(row)),
        ...unread,
      }),
    });
    const items = yield* runtime.root.until((now) => now._tag === 'Open');
    const save = (id: string) =>
      Effect.gen(function* () {
        yield* runtime.root.operations.save({ row: newVideo(id), link: id });
        return runtime.root.child('items', id)!;
      });
    return { root: runtime.root, items, save, kept, forgotten };
  });

describe('the Items', () => {
  it('keeps every step of a download, not only the last', () =>
    live(
      Effect.gen(function* () {
        const held = yield* Deferred.make<void>();
        const { save, kept } = yield* opened({
          fetch: (row, told) =>
            Effect.gen(function* () {
              yield* told.started;
              yield* told.progressed(0.25);
              yield* Deferred.await(held);
              yield* told.downloaded({ file: 'f', size: 1, readyAt: 2 });
            }),
        });
        const item = yield* save('one');
        yield* item.until(
          (now) => now._tag === 'Downloading' && now.state.progress === 0.25,
        );
        yield* Effect.sleep('10 millis');
        expect(
          kept.some(
            (row) => row.state === 'downloading' && row.progress === 0.25,
          ),
        ).toBe(true);
        yield* Deferred.succeed(held, undefined);
        yield* item.until((now) => now._tag === 'Ready');
      }),
    ));

  it('takes two arrangements at once one after the other, in the order asked', () =>
    live(
      Effect.gen(function* () {
        let inside = 0;
        let most = 0;
        const order: Array<string> = [];
        const { save } = yield* opened({
          arrange: (row, asked) =>
            Effect.gen(function* () {
              inside++;
              most = Math.max(most, inside);
              order.push(asked._tag);
              yield* Effect.sleep('5 millis');
              inside--;
              return asked._tag === 'Cancel' ? { ...row, edit: null } : row;
            }),
        });
        const item = yield* save('one');
        yield* item.until((now) => now._tag === 'Ready');
        yield* Effect.all(
          [
            item.operations.arrange({
              asked: { _tag: 'Trim', choice: 'light' },
            }),
            item.operations.arrange({ asked: { _tag: 'Cancel' } }),
          ],
          { concurrency: 'unbounded' },
        );
        expect(most).toBe(1);
        expect(order).toEqual(['Trim', 'Cancel']);
        expect(item._tag).toBe('Ready');
      }),
    ));

  it('stops a trim cancelled as it starts, and drops what it says after', () =>
    live(
      Effect.gen(function* () {
        const late = yield* Deferred.make<void>();
        const said = yield* Deferred.make<void>();
        let trims = 0;
        const { save } = yield* opened({
          arrange: (row, asked) =>
            Effect.succeed(
              asked._tag === 'Trim'
                ? {
                    ...row,
                    want: 'ready' as const,
                    edit: {
                      choice: asked.choice,
                      state: 'queued' as const,
                      step: 'waiting' as const,
                      progress: 0,
                      error: null,
                      missing: null,
                      file: null,
                      size: null,
                      length: null,
                      cuts: null,
                      askedAt: 1,
                    },
                  }
                : { ...row, want: 'download' as const, edit: null },
            ),
          trim: (_, told) =>
            Effect.andThen(
              Effect.sync(() => void trims++),
              Effect.andThen(
                Effect.forkDetach(
                  Effect.gen(function* () {
                    yield* Deferred.await(late);
                    yield* told.stepped({ state: 'working', step: 'cutting' });
                    yield* told.ended({
                      edit: {
                        choice: 'light',
                        state: 'ready',
                        step: 'cutting',
                        progress: 1,
                        error: null,
                        missing: null,
                        file: 'items/one/trimmed-1.mp4',
                        size: 1,
                        length: 1,
                        cuts: 1,
                        askedAt: 1,
                      },
                    });
                  }).pipe(
                    Effect.exit,
                    Effect.andThen(Deferred.succeed(said, undefined)),
                  ),
                ),
                Effect.never,
              ),
            ),
        });
        const item = yield* save('one');
        yield* item.until((now) => now._tag === 'Ready');
        yield* item.operations.arrange({
          asked: { _tag: 'Trim', choice: 'light' },
        });
        yield* item.until((now) => now._tag === 'Trimming');
        const back = yield* item.operations.arrange({
          asked: { _tag: 'Cancel' },
        });
        expect(back.edit).toBeNull();
        yield* Deferred.succeed(late, undefined);
        yield* Deferred.await(said);
        const after = yield* item.operations.watch({ watched: 0.5 });
        expect(after.edit).toBeNull();
        expect(item._tag).toBe('Ready');
        expect(trims).toBe(1);
      }),
    ));

  it('drops a report from any trim but the one running', () => {
    const held = {
      model: {
        row: leftTrimming,
        write: 'none',
        asked: [],
      },
      state: { _tag: 'Trimming', trim: 'now' },
      props: { download: null, read: false, trim: true },
    } as never;
    const ended = (trim: string) =>
      trimming.TrimEnded!(
        { _tag: 'TrimEnded', trim, change: { edit: null } },
        held,
      );
    const stepped = (trim: string) =>
      trimming.TrimStepped!(
        { _tag: 'TrimStepped', trim, change: { progress: 0.5 } },
        held,
      );
    const stopped = (trim: string) =>
      trimming.TrimStopped!({ _tag: 'TrimStopped', trim }, held);
    expect(ended('old')).toEqual({});
    expect(stepped('old')).toEqual({});
    expect(stopped('old')).toEqual({});
    expect(stepped('now')).toMatchObject({
      state: { _tag: 'Trimming', trim: 'now' },
    });
    expect(ended('now')).toMatchObject({
      state: { _tag: 'Trimming', trim: 'now' },
    });
    expect(stopped('now')).toMatchObject({ state: { _tag: 'Ready' } });
  });

  it('frees an Item whose arrangement dies, never leaving it stuck', () =>
    live(
      Effect.gen(function* () {
        const { save } = yield* opened({
          arrange: () => Effect.die(new Error('The disk went away')),
        });
        const item = yield* save('one');
        yield* item.until((now) => now._tag === 'Ready');
        const exit = yield* Effect.exit(
          item.operations.arrange({ asked: { _tag: 'Retry' } }),
        );
        expect(exit._tag).toBe('Failure');
        yield* item.until((now) => now._tag === 'Ready');
      }),
    ));

  it('stops a download when its video is removed, and gives the next one its turn', () =>
    live(
      Effect.gen(function* () {
        const { root, save, forgotten } = yield* opened({
          fetch: (row, told) =>
            row.id === 'one'
              ? Effect.andThen(told.started, Effect.never)
              : told.downloaded({ file: 'f', size: 1, readyAt: 2 }),
        });
        const one = yield* save('one');
        const two = yield* save('two');
        yield* one.until((now) => now._tag === 'Downloading');
        expect(two._tag).toBe('Queued');
        yield* one.operations.remove({});
        yield* two.until((now) => now._tag === 'Ready');
        expect(forgotten).toEqual(['one']);
        const after = yield* root.until(
          (now) => now.children.items.length === 1,
        );
        expect(after.model.downloads.running).toEqual([]);
      }),
    ));

  it('keeps every change after one failed save, the first insert too', () =>
    live(
      Effect.gen(function* () {
        const writes: Array<'insert' | 'update'> = [];
        const watched = yield* Deferred.make<void>();
        let tries = 0;
        const { save } = yield* opened({
          keep: (row, write) =>
            tries++ === 0
              ? Effect.fail(new ShelfFailed({ why: 'database is locked' }))
              : Effect.sync(() => {
                  writes.push(write);
                  if (row.watched === 0.5)
                    Deferred.doneUnsafe(watched, Effect.void);
                }),
        });
        const item = yield* save('one');
        yield* item.until((now) => now._tag === 'Ready');
        yield* item.operations.watch({ watched: 0.5 });
        yield* Deferred.await(watched).pipe(Effect.timeout('5 seconds'));
        expect(writes[0]).toBe('insert');
      }),
    ));

  it('answers two quick changes at once, never waiting on the first', () =>
    live(
      Effect.gen(function* () {
        const { save } = yield* opened({});
        const item = yield* save('one');
        yield* item.until((now) => now._tag === 'Ready');
        const [one, two] = yield* Effect.all(
          [
            item.operations.watch({ watched: 0.3 }),
            item.operations.watch({ watched: 0.6 }),
            item.operations.file({ folder: 'a' }),
            item.operations.file({ folder: 'b' }),
          ],
          { concurrency: 'unbounded' },
        ).pipe(
          Effect.provideService(References.MaxOpsBeforeYield, 1),
          Effect.timeout('1 second'),
        );
        expect(one!.id).toBe('one');
        expect(two!.id).toBe('one');
        expect(item.model.row).toMatchObject({ watched: 0.6, folder: 'b' });
      }),
    ));

  it('finishes an arrangement whose request was given up', () =>
    live(
      Effect.gen(function* () {
        const held = yield* Deferred.make<void>();
        const { save } = yield* opened({
          arrange: (row) =>
            Effect.as(Deferred.await(held), {
              ...row,
              want: 'summary' as const,
            }),
        });
        const item = yield* save('one');
        yield* item.until((now) => now._tag === 'Ready');
        const asked = yield* Effect.forkChild(
          item.operations.arrange({
            asked: { _tag: 'Want', want: 'summary' },
          }),
        );
        yield* item.until((now) => now._tag === 'Arranging');
        yield* Fiber.interrupt(asked);
        yield* Deferred.succeed(held, undefined);
        const after = yield* item
          .until((now) => now._tag === 'Ready')
          .pipe(Effect.timeout('1 second'));
        expect(after.model.row.want).toBe('summary');
      }),
    ));

  it('removes an Item only once its arrangement has ended', () =>
    live(
      Effect.gen(function* () {
        const held = yield* Deferred.make<void>();
        const order: Array<string> = [];
        const { save } = yield* opened({
          arrange: (row) =>
            Effect.andThen(
              Deferred.await(held),
              Effect.sync(() => {
                order.push('arranged');
                return row;
              }),
            ),
          forget: (id) => Effect.sync(() => void order.push(`forgot ${id}`)),
        });
        const item = yield* save('one');
        yield* item.until((now) => now._tag === 'Ready');
        yield* Effect.forkChild(
          item.operations.arrange({ asked: { _tag: 'Retry' } }),
        );
        yield* item.until((now) => now._tag === 'Arranging');
        const removed = yield* Effect.forkChild(item.operations.remove({}));
        yield* Effect.forkChild(
          Effect.andThen(
            item.until((now) => now.model.asked.length > 0),
            Deferred.succeed(held, undefined),
          ),
        );
        yield* Fiber.join(removed).pipe(Effect.timeout('1 second'));
        expect(order).toEqual(['arranged', 'forgot one']);
      }),
    ));

  it('starts a cancel only once the trim under way has let go of its files', () =>
    live(
      Effect.gen(function* () {
        const letGo = yield* Deferred.make<void>();
        const cancelling = yield* Deferred.make<void>();
        let trimEnded = false;
        let sawTrimEnded: boolean | null = null;
        const { save } = yield* opened({
          arrange: (row, asked) =>
            asked._tag === 'Cancel'
              ? Effect.gen(function* () {
                  sawTrimEnded = trimEnded;
                  yield* Deferred.succeed(cancelling, undefined);
                  yield* Deferred.succeed(letGo, undefined);
                  return { ...row, want: 'download' as const, edit: null };
                })
              : Effect.succeed({
                  ...row,
                  want: 'ready' as const,
                  edit: {
                    choice: 'light' as const,
                    state: 'queued' as const,
                    step: 'waiting' as const,
                    progress: 0,
                    error: null,
                    missing: null,
                    file: null,
                    size: null,
                    length: null,
                    cuts: null,
                    askedAt: 1,
                  },
                }),
          trim: () =>
            Effect.andThen(
              Effect.uninterruptible(
                Effect.andThen(
                  Deferred.await(letGo),
                  Effect.sync(() => {
                    trimEnded = true;
                  }),
                ),
              ),
              Effect.never,
            ),
        });
        const item = yield* save('one');
        yield* item.until((now) => now._tag === 'Ready');
        yield* item.operations.arrange({
          asked: { _tag: 'Trim', choice: 'light' },
        });
        yield* item.until((now) => now._tag === 'Trimming');
        const cancelled = yield* Effect.forkChild(
          item.operations.arrange({ asked: { _tag: 'Cancel' } }),
        );
        yield* Effect.raceFirst(
          Effect.andThen(
            item.until((now) => now.model.asked.length > 0),
            Deferred.succeed(letGo, undefined),
          ),
          Deferred.await(cancelling),
        );
        const back = yield* Fiber.join(cancelled).pipe(
          Effect.timeout('1 second'),
        );
        expect(sawTrimEnded).toBe(true);
        expect(back.edit).toBeNull();
      }),
    ));

  it('keeps an Item’s notes in its own turn, after an arrangement under way', () =>
    live(
      Effect.gen(function* () {
        const held = yield* Deferred.make<void>();
        const order: Array<string> = [];
        const { save } = yield* opened({
          arrange: (row) =>
            Effect.andThen(
              Deferred.await(held),
              Effect.sync(() => {
                order.push('arranged');
                return row;
              }),
            ),
          share: (id) => Effect.sync(() => void order.push(`shared ${id}`)),
        });
        const item = yield* save('one');
        yield* item.until((now) => now._tag === 'Ready');
        yield* Effect.forkChild(
          item.operations.arrange({ asked: { _tag: 'Retry' } }),
        );
        yield* item.until((now) => now._tag === 'Arranging');
        const shared = yield* Effect.forkChild(
          item.operations.share({ notes: NOTES }),
        );
        yield* item.until((now) => now.model.asked.length > 0);
        yield* Deferred.succeed(held, undefined);
        yield* Fiber.join(shared).pipe(Effect.timeout('1 second'));
        expect(order).toEqual(['arranged', 'shared one']);
      }),
    ));

  it('reaches Gone only once its row is really removed', () =>
    live(
      Effect.gen(function* () {
        let tries = 0;
        const forgotten: Array<string> = [];
        const { save } = yield* opened({
          forget: (id) =>
            tries++ === 0
              ? Effect.fail(new ShelfFailed({ why: 'database is locked' }))
              : Effect.sync(() => void forgotten.push(id)),
        });
        const item = yield* save('one');
        yield* item.until((now) => now._tag === 'Ready');
        yield* item.operations.remove({}).pipe(Effect.timeout('5 seconds'));
        expect(forgotten).toEqual(['one']);
      }),
    ));
});

describe('the Items, checking their tools', () => {
  it('says when the tools check breaks, rather than checking for ever', () =>
    live(
      Effect.gen(function* () {
        const runtime = yield* Runtime.scoped(Items, {
          layer: Layer.succeed(Shelf, {
            load: Effect.succeed([]),
            keep: () => Effect.void,
            forget: () => Effect.void,
            share: () => Effect.void,
            missing: Effect.die(new Error('which would not run')),
            install: () => '',
            said: () => Effect.void,
            fetch: () => Effect.void,
            read: () => Effect.void,
            trim: () => Effect.void,
            arrange: (row) => Effect.succeed(row),
            ...unread,
          }),
        });
        const items = yield* runtime.root
          .until((now) => now._tag !== 'Recovering' && now._tag !== 'Checking')
          .pipe(Effect.timeout('1 second'));
        expect(items._tag).toBe('Unchecked');
      }),
    ));
});
