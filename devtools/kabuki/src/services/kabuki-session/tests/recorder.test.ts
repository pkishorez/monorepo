import { Effect } from 'effect';
import type { Scope } from 'effect';
import { describe, expect, it, vi } from 'vitest';
import type { Snapshot } from '@kestack/kabuki';
import { startRecorder } from '../real/index.ts';
import { started } from './diary.ts';

const run = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const settle = Effect.gen(function* () {
  for (let i = 0; i < 10; i++) yield* Effect.yieldNow;
});

const textsOf = (snapshot: Snapshot) =>
  (
    snapshot.root.model as { readonly notes: ReadonlyArray<{ text: string }> }
  ).notes.map(({ text }) => text);

const writing = Effect.gen(function* () {
  const diary = yield* started;
  const recorder = startRecorder(diary.app);
  const live: Array<Snapshot> = [diary.runtime.snapshot];
  const write = (text: string) =>
    Effect.gen(function* () {
      diary.write(text, live.length);
      yield* settle;
      live.push(diary.runtime.snapshot);
    });
  return { ...diary, recorder, live, write };
});

describe('the Recorder', () => {
  it('reads no Snapshot while it records', () =>
    run(
      Effect.gen(function* () {
        const diary = yield* started;
        const recorder = startRecorder(diary.app);
        const read = vi.spyOn(diary.runtime, 'snapshot', 'get');
        diary.write('first', 0);
        diary.bump();
        yield* settle;
        expect(recorder.entries).toHaveLength(2);
        expect(read).not.toHaveBeenCalled();
        read.mockRestore();
      }),
    ));

  it('records each entry the app plays, numbered from the start', () =>
    run(
      Effect.gen(function* () {
        const { recorder, write, bump } = yield* writing;
        yield* write('first');
        bump();
        yield* settle;
        expect(recorder.entries.map(({ id }) => id)).toEqual([0, 1]);
        expect(recorder.entries.map(({ entry }) => entry.to)).toEqual([
          'Diary',
          'Diary/counter',
        ]);
        expect(recorder.head).toBe(1);
        expect(textsOf(recorder.start!)).toEqual([]);
      }),
    ));

  it('gives the Snapshot after any entry, the same as the app was then', () =>
    run(
      Effect.gen(function* () {
        const { recorder, write, live } = yield* writing;
        for (const text of ['a', 'b', 'c', 'd']) yield* write(text);
        const ids = recorder.entries.map(({ id }) => id);
        expect(recorder.snapshotAt(null)).toEqual(live[0]);
        for (const [index, id] of ids.entries())
          expect(recorder.snapshotAt(id)).toEqual(live[index + 1]);
        expect(recorder.snapshotAt(ids[1]!)).toEqual(live[2]);
        expect(() => recorder.snapshotAt(99)).toThrow(RangeError);
      }),
    ));

  it('plays an entry again with what came of it', () =>
    run(
      Effect.gen(function* () {
        const { recorder, write, live } = yield* writing;
        yield* write('a');
        yield* write('b');
        const { before, after, played } = recorder.replayed(1);
        expect(before).toEqual(live[1]);
        expect(after).toEqual(live[2]);
        expect(played.outcome).toBe('handled');
      }),
    ));

  it('Seeks a past entry while the app runs on, and goes back to the Head', () =>
    run(
      Effect.gen(function* () {
        const { recorder, write, app } = yield* writing;
        yield* write('a');
        yield* write('b');
        recorder.seek(0);
        expect(recorder.seeking).toBe(0);
        expect(textsOf(app.seeking!)).toEqual(['a']);
        recorder.seek(null);
        expect(recorder.seeking).toBe('start');
        recorder.toHead();
        expect(recorder.seeking).toBeNull();
        expect(app.seeking).toBeNull();
      }),
    ));

  it('Forks: drops the entries after the one it Forks from, and the app carries on from there', () =>
    run(
      Effect.gen(function* () {
        const { recorder, write, live, runtime } = yield* writing;
        for (const text of ['a', 'b', 'c']) yield* write(text);
        const line = recorder.line;
        recorder.fork(0);
        yield* settle;
        expect(recorder.line).not.toBe(line);
        expect(recorder.entries.map(({ id }) => id)).toEqual([0]);
        expect(textsOf(runtime.snapshot)).toEqual(['a']);
        yield* write('d');
        expect(textsOf(runtime.snapshot)).toEqual(['a', 'd']);
        expect(recorder.entries.map(({ id }) => id)).toEqual([0, 3]);
        expect(recorder.snapshotAt(0)).toEqual(live[1]);
        expect(recorder.snapshotAt(3)).toEqual(live.at(-1));
        recorder.fork(null);
        yield* settle;
        expect(recorder.entries).toEqual([]);
        expect(textsOf(runtime.snapshot)).toEqual([]);
      }),
    ));

  it('folds the oldest entries into its start past its window, and still gives every Snapshot right', () =>
    run(
      Effect.gen(function* () {
        const { recorder, write, live } = yield* writing;
        recorder.keep(2);
        for (const text of ['a', 'b', 'c', 'd', 'e']) yield* write(text);
        const line = recorder.line;
        expect(recorder.entries.map(({ id }) => id)).toEqual([3, 4]);
        expect(recorder.start).toEqual(live[3]);
        expect(recorder.snapshotAt(3)).toEqual(live[4]);
        expect(recorder.snapshotAt(4)).toEqual(live[5]);
        recorder.keep(0);
        expect(recorder.entries).toEqual([]);
        expect(recorder.start).toEqual(live[5]);
        expect(recorder.line).toBe(line);
      }),
    ));

  it('starts a new line from the app as it is when the app is started over', () =>
    run(
      Effect.gen(function* () {
        const { recorder, write, app } = yield* writing;
        yield* write('a');
        const line = recorder.line;
        app.startOver();
        yield* settle;
        expect(recorder.line).not.toBe(line);
        expect(recorder.entries).toEqual([]);
        expect(textsOf(recorder.start!)).toEqual([]);
        yield* write('b');
        expect(recorder.entries.map(({ id }) => id)).toEqual([1]);
      }),
    ));

  it('starts a new line on the new Runtime when the app reopens', () =>
    run(
      Effect.gen(function* () {
        const { recorder, write, app } = yield* writing;
        yield* write('a');
        yield* Effect.promise(() => app.reopen());
        yield* settle;
        expect(recorder.entries).toEqual([]);
        app.runtime!.root.send({
          _tag: 'Wrote',
          note: { at: new Date(1), text: 'b' },
        } as never);
        yield* settle;
        expect(recorder.entries).toHaveLength(1);
        expect(textsOf(recorder.snapshotAt(recorder.head))).toEqual(['b']);
      }),
    ));
});
