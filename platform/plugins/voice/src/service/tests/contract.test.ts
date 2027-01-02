import 'fake-indexeddb/auto';
import { FakeWorld } from '@kestack/kabuki/fake';
import { Effect, Fiber, Option, Stream } from 'effect';
import type { Layer, Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { voice } from '../fake.ts';
import { Voice } from '../service.ts';
import { transaction } from '../shared/index.ts';
import type { NoteNow } from '../voice.ts';
import { listenInPage, plugInMicrophone } from './fakes.ts';

const ADA = { owner: 'ada' };

const WORD_MS = 90;
const WORD_FRAMES = WORD_MS * 16;

interface Person {
  readonly says: (words: string) => Effect.Effect<void>;
  readonly isCalled: Effect.Effect<void>;
  readonly pullsThePlug: Effect.Effect<void>;
  readonly refuses: Effect.Effect<void>;
  readonly breaksWriting: Effect.Effect<void>;
  readonly mendsWriting: Effect.Effect<void>;
}

interface Place {
  readonly person: Person;
  readonly layer: Layer.Layer<Voice>;
  readonly learnsScript: Effect.Effect<void>;
}

const onFake = (script: string): Place => {
  const world = FakeWorld.make([voice]);
  const press = (control: string, payload = {}) =>
    Effect.asVoid(Effect.orDie(world.control('voice', control, payload)));
  return {
    layer: world.layer,
    learnsScript: press('SayNext', { text: script }),
    person: {
      says: (words) =>
        Effect.asVoid(TestClock.adjust(words.split(' ').length * WORD_MS)),
      isCalled: press('TakeMicrophoneAway'),
      pullsThePlug: press('UnplugMicrophone'),
      refuses: press('RefuseMicrophone'),
      breaksWriting: press('BreakWriting'),
      mendsWriting: press('MendWriting'),
    },
  };
};

const onReal = (script: string): Place => {
  const all = script.split(' ');
  const microphone = plugInMicrophone();
  const tell = (act: () => void) => Effect.sync(act);
  let breaks = false;
  let sound: number[] = [];
  listenInPage(({ pcm, isFirst, isLast }) => {
    if (breaks) return { error: 'The model is gone.' };
    sound = [...(isFirst ? [] : sound), ...pcm];
    const said = all.flatMap((text, at) => {
      const start = sound.indexOf(at + 1);
      if (start < 0) return [];
      const atMs = start / 16;
      return [{ text, atMs, endMs: (sound.lastIndexOf(at + 1) + 1) / 16 }];
    });
    return isLast ? { words: said, draft: [] } : { words: [], draft: said };
  });
  return {
    layer: Voice.layer,
    learnsScript: Effect.void,
    person: {
      says: (words) =>
        tell(() => {
          for (const word of words.split(' '))
            microphone.hearsSound(
              new Int16Array(WORD_FRAMES).fill(all.indexOf(word) + 1),
            );
        }),
      isCalled: tell(microphone.isCalled),
      pullsThePlug: tell(microphone.isTaken),
      refuses: tell(microphone.isRefused),
      breaksWriting: tell(() => {
        breaks = true;
      }),
      mendsWriting: tell(() => {
        breaks = false;
      }),
    },
  };
};

const texts = (words: NoteNow['words']) =>
  words.map(({ text }) => text).join(' ');

const until = (
  changes: Stream.Stream<NoteNow>,
  holds: (now: NoteNow) => boolean,
) =>
  Effect.map(Stream.runHead(Stream.filter(changes, holds)), Option.getOrThrow);

const last = (changes: Stream.Stream<NoteNow>) =>
  Effect.map(Stream.runCollect(changes), (all) => all.at(-1)!);

afterEach(async () => {
  vi.unstubAllGlobals();
  for (const store of ['notes', 'samples', 'transcripts'] as const)
    await transaction(store, (kept) => kept.clear(), 'readwrite');
});

describe.each([
  { name: 'its Fake', on: onFake, isFake: true },
  { name: 'the real one, in a browser', on: onReal, isFake: false },
])('Voice, on $name', ({ on, isFake }) => {
  const run = <A, E>(
    script: string,
    checks: (person: Person) => Effect.Effect<A, E, Voice | Scope.Scope>,
  ) => {
    const { person, layer, learnsScript } = on(script);
    const ready = Effect.andThen(learnsScript, checks(person)).pipe(
      Effect.scoped,
      Effect.provide(layer),
    );
    return Effect.runPromise(
      isFake ? Effect.provide(ready, TestClock.layer()) : ready,
    );
  };

  it('writes down what is said, and ends its changes once it is stopped', () =>
    run('water the plants', (person) =>
      Effect.gen(function* () {
        const { record, notes } = yield* Voice;
        const note = yield* record(ADA);
        yield* person.says('water the plants');
        const talking = yield* until(
          note.changes,
          ({ words, draft }) =>
            texts([...words, ...draft]) === 'water the plants',
        );
        expect(talking).toMatchObject({ state: 'Recording', ms: 270 });
        yield* note.stop;
        const done = yield* last(note.changes);
        expect(done).toMatchObject({ state: 'Stopped', ms: 270, draft: [] });
        expect(texts(done.words)).toBe('water the plants');
        expect(yield* notes.list).toMatchObject([
          { id: note.id, state: 'Stopped', ms: 270 },
        ]);
      }),
    ));

  it('settles the words at a pause, and goes on after it', () =>
    run('one two three four five six', (person) =>
      Effect.gen(function* () {
        const note = yield* (yield* Voice).record(ADA);
        yield* person.says('one two three');
        yield* note.pause;
        const paused = yield* until(
          note.changes,
          ({ words }) => words.length === 3,
        );
        expect(paused).toMatchObject({ state: 'Paused', ms: 270, draft: [] });
        expect((yield* Effect.flip(note.beginMark)).reason).toBe('Failed');
        yield* note.resume;
        yield* person.says('four five six');
        yield* note.stop;
        const done = yield* last(note.changes);
        expect(done.ms).toBe(540);
        expect(texts(done.words)).toBe('one two three four five six');
      }),
    ));

  it('is paused by a phone call, and goes on when it is asked to', () =>
    run('call me back later today please', (person) =>
      Effect.gen(function* () {
        const note = yield* (yield* Voice).record(ADA);
        yield* person.says('call me back');
        yield* person.isCalled;
        const paused = yield* until(
          note.changes,
          ({ state, words }) => state === 'Paused' && words.length === 3,
        );
        expect(texts(paused.words)).toBe('call me back');
        yield* note.resume;
        yield* person.says('later today please');
        yield* note.stop;
        expect(texts((yield* last(note.changes)).words)).toBe(
          'call me back later today please',
        );
      }),
    ));

  it('ends when its microphone is gone, and keeps what was said', () =>
    run('call me back', (person) =>
      Effect.gen(function* () {
        const note = yield* (yield* Voice).record(ADA);
        yield* person.says('call me back');
        yield* person.pullsThePlug;
        const now = yield* last(note.changes);
        expect(now).toMatchObject({ state: 'Interrupted', draft: [] });
        expect(texts(now.words)).toBe('call me back');
        expect((yield* Effect.flip(note.resume)).reason).toBe('Failed');
      }),
    ));

  it('records one thing at a time, and touches no note that is live', () =>
    run('hello', () =>
      Effect.gen(function* () {
        const { record, current, notes } = yield* Voice;
        yield* Effect.scoped(
          Effect.gen(function* () {
            const note = yield* record(ADA);
            expect((yield* current)?.id).toBe(note.id);
            for (const refused of [
              Effect.scoped(record(ADA)),
              notes.playback(note.id),
              notes.remove(note.id),
            ])
              expect((yield* Effect.flip(refused)).reason).toBe('Busy');
          }),
        );
        expect(yield* current).toBeNull();
        const [kept] = yield* notes.list;
        expect(kept?.state).toBe('Stopped');
        yield* notes.playback(kept!.id);
        yield* notes.remove(kept!.id);
        expect(yield* notes.list).toEqual([]);
        for (const gone of [notes.playback(kept!.id), notes.remove(kept!.id)])
          expect((yield* Effect.flip(gone)).reason).toBe('Failed');
        expect(yield* Stream.runCollect(notes.write(kept!.id))).toEqual([]);
        yield* Effect.scoped(record(ADA));
      }),
    ));

  it('keeps only the notes of the owners named, and ends a recording of anyone else', () =>
    run('hello', () =>
      Effect.gen(function* () {
        const { record, current, notes } = yield* Voice;
        for (const owner of ['ada', 'grace'])
          yield* Effect.scoped(record({ owner }));
        yield* record(ADA);
        yield* notes.keepOnly(['grace']);
        expect(yield* current).toBeNull();
        expect(yield* notes.list).toMatchObject([{ owner: 'grace' }]);
        yield* notes.keepOnly([]);
        expect(yield* notes.list).toEqual([]);
      }),
    ));

  it('says that the microphone is refused, and keeps no note of it', () =>
    run('hello', (person) =>
      Effect.gen(function* () {
        const { record, notes } = yield* Voice;
        yield* person.refuses;
        expect((yield* Effect.flip(record(ADA))).reason).toBe('Refused');
        expect(yield* notes.list).toEqual([]);
      }),
    ));

  it('records on when words can not be written, and writes them when asked again', () =>
    run('buy some milk', (person) =>
      Effect.gen(function* () {
        const { record, notes } = yield* Voice;
        yield* person.breaksWriting;
        const note = yield* record(ADA);
        yield* person.says('buy some milk');
        const now = yield* until(
          note.changes,
          ({ problem }) => problem !== null,
        );
        expect(now).toMatchObject({ state: 'Recording', words: [], draft: [] });
        yield* note.stop;
        expect((yield* last(note.changes)).problem).not.toBeNull();
        const write = Effect.gen(function* () {
          const writing = yield* Effect.forkChild(last(notes.write(note.id)));
          if (isFake) yield* TestClock.adjust('1 second');
          return yield* Fiber.join(writing);
        });
        expect((yield* write).problem).not.toBeNull();
        yield* person.mendsWriting;
        const written = yield* write;
        expect(written.problem).toBeNull();
        expect(texts(written.words)).toBe('buy some milk');
      }),
    ));
});

describe('Voice, only on its Fake', () => {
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

  it('ends its changes only once words that come late are there', () =>
    run((press) =>
      Effect.gen(function* () {
        const { record } = yield* Voice;
        yield* press('SayNext', { text: 'call me back' });
        yield* press('WriteLate');
        const note = yield* record(ADA);
        yield* TestClock.adjust('1 second');
        const now = yield* until(note.changes, () => true);
        expect(now).toMatchObject({ words: [], draft: [] });
        const ending = yield* Effect.forkChild(last(note.changes));
        yield* Effect.forkChild(note.stop);
        yield* TestClock.adjust('1 second');
        expect(texts((yield* Fiber.join(ending)).words)).toBe('call me back');
      }),
    ));

  it('starts to record only once its microphone does, and may never', () =>
    run((press) =>
      Effect.gen(function* () {
        const { record, notes } = yield* Voice;
        yield* press('HoldMicrophone');
        const starting = yield* Effect.forkChild(record(ADA));
        yield* TestClock.adjust('1 second');
        expect(yield* notes.list).toEqual([]);
        yield* press('LetMicrophoneStart');
        yield* (yield* Fiber.join(starting)).stop;
        yield* press('StartStuck');
        const stuck = yield* Effect.forkChild(Effect.flip(record(ADA)));
        yield* TestClock.adjust('1 second');
        expect((yield* Fiber.join(stuck)).why).toBe(
          'The microphone did not start.',
        );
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
        expect((yield* Effect.flip(record(ADA))).reason).toBe('Failed');
        yield* press('PlugInMicrophone');
        expect((yield* Fiber.join(seen)).map(({ _tag }) => _tag)).toEqual([
          'Available',
          'Unavailable',
          'Available',
        ]);
      }),
    ));
});
