import { FakeWorld } from '@kestack/kabuki/fake';
import { Effect, Fiber, Option, Stream } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { describe, expect, it } from 'vitest';
import { voice } from '../fake.ts';
import { Voice } from '../service.ts';
import type { NoteNow } from '../voice.ts';

const texts = (words: NoteNow['words']) => words.map(({ text }) => text);

const first = (changes: Stream.Stream<NoteNow>) =>
  Effect.map(Stream.runHead(changes), Option.getOrThrow);

const last = (changes: Stream.Stream<NoteNow>) =>
  Effect.map(Stream.runCollect(changes), (all) => all.at(-1)!);

describe('Voice, on its Fake', () => {
  const run = <A, E>(
    checks: (
      press: (control: string, payload?: object) => Effect.Effect<unknown>,
    ) => Effect.Effect<A, E, Voice | Scope.Scope>,
  ) => {
    const world = FakeWorld.make([voice]);
    return Effect.runPromise(
      checks((control, payload = {}) =>
        Effect.orDie(world.control('voice', control, payload)),
      ).pipe(
        Effect.scoped,
        Effect.provide(world.layer),
        Effect.provide(TestClock.layer()),
      ),
    );
  };

  it('hears what is said word by word, and settles it all at the stop', () =>
    run((press) =>
      Effect.gen(function* () {
        const { record, notes } = yield* Voice;
        yield* press('SayNext', { text: 'water the plants on Friday' });
        const note = yield* record;
        yield* TestClock.adjust('280 millis');
        const early = yield* first(note.changes);
        expect(texts(early.words)).toEqual(['water']);
        expect(texts(early.draft)).toEqual(['the', 'plants']);
        expect(early).toMatchObject({ state: 'Recording', ms: 270 });
        expect(early.wave.peaks.length).toBe(5);
        yield* note.stop;
        const done = yield* last(note.changes);
        expect(done).toMatchObject({ state: 'Stopped', draft: [] });
        expect(texts(done.words)).toEqual(['water', 'the', 'plants']);
        expect(yield* notes.list).toMatchObject([
          { id: note.id, state: 'Stopped', ms: 270 },
        ]);
      }),
    ));

  it('goes on recording silence after the last word, with the last two seconds of loudness', () =>
    run((press) =>
      Effect.gen(function* () {
        yield* press('SayNext', { text: 'hello' });
        const note = yield* (yield* Voice).record;
        yield* TestClock.adjust('4500 millis');
        const now = yield* first(note.changes);
        expect(texts(now.words)).toEqual(['hello']);
        expect(now.ms).toBe(4500);
        expect(now.wave).toMatchObject({ from: 50 });
        expect(now.wave.peaks.length).toBe(40);
      }),
    ));

  it('ends its changes once it is stopped and written, for whoever was watching', () =>
    run(() =>
      Effect.gen(function* () {
        const note = yield* (yield* Voice).record;
        const watching = yield* Effect.forkChild(last(note.changes));
        yield* TestClock.adjust('1 second');
        yield* note.stop;
        expect((yield* Fiber.join(watching)).state).toBe('Stopped');
      }),
    ));

  it('adds nothing while it is paused, and goes on with the next word', () =>
    run((press) =>
      Effect.gen(function* () {
        yield* press('SayNext', { text: 'one two' });
        const note = yield* (yield* Voice).record;
        yield* TestClock.adjust('90 millis');
        yield* note.pause;
        yield* TestClock.adjust('5 seconds');
        const paused = yield* first(note.changes);
        expect(paused).toMatchObject({ state: 'Paused', ms: 90, draft: [] });
        expect(texts(paused.words)).toEqual(['one']);
        yield* note.resume;
        yield* TestClock.adjust('200 millis');
        expect(texts((yield* first(note.changes)).words)).toEqual([
          'one',
          'two',
        ]);
      }),
    ));

  it('records one thing at a time, and keeps it when its Scope closes', () =>
    run(() =>
      Effect.gen(function* () {
        const { record, current, notes } = yield* Voice;
        yield* Effect.scoped(
          Effect.gen(function* () {
            const note = yield* record;
            expect((yield* current)?.id).toBe(note.id);
            expect((yield* Effect.flip(Effect.scoped(record))).reason).toBe(
              'Busy',
            );
            expect((yield* Effect.flip(notes.remove(note.id))).reason).toBe(
              'Busy',
            );
          }),
        );
        expect(yield* current).toBeNull();
        const [kept] = yield* notes.list;
        expect(kept?.state).toBe('Stopped');
        yield* notes.remove(kept!.id);
        expect(yield* notes.list).toEqual([]);
        yield* Effect.scoped(record);
      }),
    ));

  it('says so when the microphone is refused, and records once it is allowed', () =>
    run((press) =>
      Effect.gen(function* () {
        const { record } = yield* Voice;
        yield* press('RefuseMicrophone');
        expect((yield* Effect.flip(record)).reason).toBe('Refused');
        yield* press('AllowMicrophone');
        yield* record;
      }),
    ));

  it('ends its changes only once words that come late are there', () =>
    run((press) =>
      Effect.gen(function* () {
        const { record } = yield* Voice;
        yield* press('SayNext', { text: 'call me back' });
        yield* press('WriteLate');
        const note = yield* record;
        yield* TestClock.adjust('1 second');
        const now = yield* first(note.changes);
        expect(now).toMatchObject({ words: [], draft: [] });
        const ending = yield* Effect.forkChild(last(note.changes));
        yield* Effect.forkChild(note.stop);
        yield* TestClock.adjust('1 second');
        expect(texts((yield* Fiber.join(ending)).words)).toEqual([
          'call',
          'me',
          'back',
        ]);
      }),
    ));

  it('keeps what was said when a phone call takes the microphone', () =>
    run((press) =>
      Effect.gen(function* () {
        const { record } = yield* Voice;
        yield* press('SayNext', { text: 'call me back' });
        const note = yield* record;
        yield* TestClock.adjust('180 millis');
        yield* press('TakeMicrophoneAway');
        const now = yield* last(note.changes);
        expect(now).toMatchObject({ state: 'Interrupted', draft: [] });
        expect(texts(now.words)).toEqual(['call', 'me']);
        expect((yield* Effect.flip(note.resume)).reason).toBe('Failed');
      }),
    ));

  it('records on when words can not be written, and writes them when asked again', () =>
    run((press) =>
      Effect.gen(function* () {
        const { record, notes } = yield* Voice;
        yield* press('SayNext', { text: 'buy some milk' });
        yield* press('BreakWriting');
        const note = yield* record;
        yield* TestClock.adjust('300 millis');
        const now = yield* first(note.changes);
        expect(now).toMatchObject({ state: 'Recording', words: [], draft: [] });
        expect(now.problem).not.toBeNull();
        yield* note.stop;
        expect((yield* last(note.changes)).problem).not.toBeNull();
        const write = Effect.gen(function* () {
          const writing = yield* Effect.forkChild(last(notes.write(note.id)));
          yield* TestClock.adjust('1 second');
          return yield* Fiber.join(writing);
        });
        expect((yield* write).problem).not.toBeNull();
        yield* press('MendWriting');
        const written = yield* write;
        expect(written.problem).toBeNull();
        expect(texts(written.words)).toEqual(['buy', 'some', 'milk']);
      }),
    ));

  it('tells at once when the microphone is unplugged and plugged in', () =>
    run((press) =>
      Effect.gen(function* () {
        const { support, record } = yield* Voice;
        const seen = yield* Effect.forkChild(
          Stream.runCollect(Stream.take(support, 3)),
          { startImmediately: true },
        );
        yield* TestClock.adjust('1 millis');
        yield* press('UnplugMicrophone');
        yield* TestClock.adjust('1 millis');
        expect((yield* Effect.flip(record)).reason).toBe('Failed');
        yield* press('PlugInMicrophone');
        expect((yield* Fiber.join(seen)).map(({ _tag }) => _tag)).toEqual([
          'Available',
          'Unavailable',
          'Available',
        ]);
      }),
    ));

  it('marks a moment and a stretch of time on the recording', () =>
    run(() =>
      Effect.gen(function* () {
        const { record, notes } = yield* Voice;
        const note = yield* record;
        yield* TestClock.adjust('180 millis');
        const stroke = yield* note.beginMark;
        yield* TestClock.adjust('180 millis');
        const pin = yield* note.beginMark;
        yield* pin.point('Pin', { x: 1 });
        yield* stroke.end('Stroke', {});
        const [kept] = yield* notes.list;
        expect(kept?.marks).toMatchObject([
          { label: 'Stroke', atMs: 180, endMs: 360 },
          { label: 'Pin', atMs: 360, metadata: { x: 1 } },
        ]);
        yield* note.pause;
        expect((yield* Effect.flip(note.beginMark)).reason).toBe('Failed');
      }),
    ));
});
