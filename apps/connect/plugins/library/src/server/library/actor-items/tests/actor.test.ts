import { Deferred, Effect, Layer, type Scope } from 'effect';
import { describe, expect, it } from 'vitest';
import { Runtime } from '@kestack/kabuki';
import {
  type Asked,
  type Fetching,
  type Row,
  Shelf,
  type Trimming,
} from '../../services/shelf/contract/index.ts';
import { leftTrimming, newVideo } from '../../services/shelf/fake/index.ts';
import { trimming } from '../children/actor-item/logic/index.ts';
import { Items } from '../index.ts';

const live = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

interface Opened {
  readonly fetch?: (row: Row, told: Fetching) => Effect.Effect<void>;
  readonly arrange?: (row: Row, asked: Asked) => Effect.Effect<Row>;
  readonly trim?: (row: Row, told: Trimming) => Effect.Effect<void>;
}

const opened = ({ fetch, arrange, trim }: Opened) =>
  Effect.gen(function* () {
    const kept: Array<Row> = [];
    const forgotten: Array<string> = [];
    const runtime = yield* Runtime.scoped(Items, {
      layer: Layer.succeed(Shelf, {
        load: Effect.succeed([]),
        keep: (row) => Effect.sync(() => void kept.push(row)),
        forget: (id) => Effect.sync(() => void forgotten.push(id)),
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
    expect(ended('old')).toEqual({});
    expect(stepped('old')).toEqual({});
    expect(stepped('now')).toMatchObject({
      state: { _tag: 'Trimming', trim: 'now' },
    });
    expect(ended('now')).toMatchObject({ state: { _tag: 'Ready' } });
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
});
