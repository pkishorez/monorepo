import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import { Effect, Fiber, Option, Stream } from 'effect';
import type { Duration, Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Part, VoicePlugin } from '../../contract/index.ts';
import { transaction } from '../shared/index.ts';
import { Voice } from '../service.ts';
import type { Note, NoteNow } from '../voice.ts';
import { listenInPage, plugInMicrophone, type Heard } from './fakes.ts';

const ADA = { owner: 'ada' };

const native = vi.hoisted(() => ({
  plugin: undefined as object | undefined,
  platform: 'Browser',
}));
vi.mock('@kestack/web-platform/plugins', () => ({
  nativePlugin: () => Option.fromUndefinedOr(native.plugin),
  platform: () => ({ _tag: native.platform }),
}));

const texts = (words: NoteNow['words']) => words.map(({ text }) => text);
const last = (changes: Stream.Stream<NoteNow>) =>
  Effect.map(Stream.runCollect(changes), (all) => all.at(-1)!);
const until = (note: Note, holds: (now: NoteNow) => boolean) =>
  note.changes.pipe(
    Stream.filter(holds),
    Stream.runHead,
    Effect.map(Option.getOrThrow),
    Effect.timeout('3 seconds'),
  );
const run = <A, E>(checks: Effect.Effect<A, E, Voice | Scope.Scope>) =>
  Effect.runPromise(checks.pipe(Effect.scoped, Effect.provide(Voice.layer)));
const keep = (id: string, kept: object, samples: Int16Array, at = 0) =>
  Effect.promise(async () => {
    await transaction(
      'notes',
      (store) => store.put({ id, created: 1, marks: [], ...kept }, id),
      'readwrite',
    );
    await transaction(
      'samples',
      (store) => store.put(samples, [id, at]),
      'readwrite',
    );
  });

const atOnce = <A, E>(checks: Effect.Effect<A, E, Voice | Scope.Scope>) =>
  Effect.runPromise(
    checks.pipe(
      Effect.scoped,
      Effect.provide(Voice.layer),
      Effect.provide(TestClock.layer()),
    ),
  );

const settle = Effect.promise(async () => {
  for (let turn = 0; turn < 20; turn++)
    await new Promise((resolve) => setImmediate(resolve));
});

const pass = (time: Duration.Input) =>
  Effect.andThen(settle, Effect.andThen(TestClock.adjust(time), settle));

const startsToRecord = Effect.flatMap(Voice, ({ record }) =>
  Effect.forkChild(Effect.exit(Effect.scoped(record(ADA))), {
    startImmediately: true,
  }),
);

const NOT_STARTED = {
  reason: 'Failed',
  why: 'The microphone did not start.',
};

let microphone: ReturnType<typeof plugInMicrophone>;
beforeEach(() => {
  microphone = plugInMicrophone();
});
afterEach(async () => {
  native.plugin = undefined;
  native.platform = 'Browser';
  vi.unstubAllGlobals();
  for (const store of ['notes', 'samples', 'transcripts'] as const)
    await transaction(store, (kept) => kept.clear(), 'readwrite');
});

it('says why there is no voice: no microphone, or an app built without the plugin', async () => {
  const support = Effect.flatMap(Voice, ({ support }) =>
    Effect.map(Stream.runHead(support), Option.getOrThrow),
  );
  expect(await run(support)).toEqual({ _tag: 'Available' });
  native.platform = 'IosApp';
  expect(await run(support)).toEqual({
    _tag: 'Unavailable',
    reason: 'AppLacksPlugin',
  });
  native.platform = 'Browser';
  vi.stubGlobal('navigator', {});
  expect(await run(support)).toEqual({
    _tag: 'Unavailable',
    reason: 'NoMicrophone',
  });
});

it('drafts words while it records, settles them at the stop, and ends its changes', () => {
  const sent: [number, boolean, boolean][] = [];
  listenInPage(({ pcm, isFirst, isLast }) => {
    sent.push([pcm.length, isFirst, isLast]);
    const said = [{ text: 'hello', atMs: 100, endMs: 600 }];
    return isLast ? { words: said, draft: [] } : { words: [], draft: said };
  });
  return run(
    Effect.gen(function* () {
      const { record, notes } = yield* Voice;
      const note = yield* record(ADA);
      microphone.hears(16000);
      const talking = yield* until(note, ({ draft }) => draft.length > 0);
      expect(talking).toMatchObject({ state: 'Recording', ms: 1000 });
      expect(talking.wave.peaks).toHaveLength(20);
      microphone.hears(8000);
      yield* note.stop;
      const done = yield* last(note.changes);
      expect(done).toMatchObject({ state: 'Stopped', ms: 1500, draft: [] });
      expect(texts(done.words)).toEqual(['hello']);
      expect(sent).toEqual([
        [16000, true, false],
        [8000, false, true],
      ]);
      expect(yield* notes.list).toMatchObject([{ id: note.id, ms: 1500 }]);
    }),
  );
});

it('records only once the first sound is in', () =>
  atOnce(
    Effect.gen(function* () {
      microphone.givesNoSound();
      const starting = yield* startsToRecord;
      yield* pass('1 second');
      expect(microphone.isListening()).toBe(true);
      expect(starting.pollUnsafe()).toBeUndefined();
      microphone.firstSound();
      yield* pass('20 millis');
      expect(starting.pollUnsafe()).toBeDefined();
    }),
  ));

it('gives up on a microphone without a sound, and starts when asked again', () =>
  atOnce(
    Effect.gen(function* () {
      const { record, notes } = yield* Voice;
      microphone.givesNoSound();
      const starting = yield* Effect.forkChild(Effect.flip(record(ADA)), {
        startImmediately: true,
      });
      yield* pass('8 seconds');
      expect(yield* Fiber.join(starting)).toMatchObject(NOT_STARTED);
      expect(microphone.isListening()).toBe(false);
      expect(yield* notes.list).toEqual([]);
      microphone.givesSound();
      yield* record(ADA);
    }),
  ));

it('listens to nobody when it was given up before the person allowed it', () =>
  atOnce(
    Effect.gen(function* () {
      const { record, notes } = yield* Voice;
      const allow = microphone.asksFirst();
      const starting = yield* startsToRecord;
      yield* pass('15 seconds');
      expect(starting.pollUnsafe()).toBeUndefined();
      yield* Fiber.interrupt(starting);
      allow();
      yield* settle;
      expect(microphone.isListening()).toBe(false);
      expect(yield* notes.list).toEqual([]);
      yield* record(ADA);
      expect(microphone.isListening()).toBe(true);
    }),
  ));

const plugInPhone = (own: Partial<VoicePlugin>) => {
  native.platform = 'IosApp';
  native.plugin = {
    start: async () => {},
    pause: async () => {},
    resume: async () => {},
    stop: async () => {},
    status: async () => ({
      frames: 160,
      state: 'Recording',
      wave: { from: 0, peaks: [] },
    }),
    read: async () => ({ data: '' }),
    remove: async () => {},
    warm: async () => {},
    close: async () => {},
    addListener: async () => ({ remove: async () => {} }),
    hear: async () => ({ words: [], draft: [] }),
    ...own,
  } satisfies VoicePlugin;
};

const neverAnswers = () => new Promise<never>(() => {});

it('starts on an iPhone, which never answers a method its plugin does not list', () => {
  const swift = readFileSync(
    new URL(
      '../../../ios/Sources/VoicePlugin/VoicePlugin.swift',
      import.meta.url,
    ),
    'utf8',
  );
  const [, listed = ''] = /pluginMethods[^=]*= \[([^\]]*)\]/.exec(swift) ?? [];
  const methods = [...listed.matchAll(/"(\w+)"/g)].map(([, name]) => name);
  expect(methods).toContain('start');
  plugInPhone({});
  native.plugin = new Proxy(native.plugin!, {
    get: (plugin, name) =>
      name === 'addListener' || methods.includes(String(name))
        ? Reflect.get(plugin, name)
        : neverAnswers,
  });
  return atOnce(
    Effect.gen(function* () {
      const starting = yield* startsToRecord;
      yield* pass('1 second');
      expect(starting.pollUnsafe()).toMatchObject({ _tag: 'Success' });
    }),
  );
});

it('goes on with a phone that pauses it before its first sound', () => {
  let isPaused = true;
  plugInPhone({
    resume: async () => {
      isPaused = false;
    },
    status: async () => ({
      frames: isPaused ? 0 : 160,
      state: isPaused ? 'Paused' : 'Recording',
      wave: { from: 0, peaks: [] },
    }),
  });
  return atOnce(
    Effect.gen(function* () {
      const starting = yield* startsToRecord;
      yield* pass('20 millis');
      expect(starting.pollUnsafe()).toMatchObject({ _tag: 'Success' });
      expect(isPaused).toBe(false);
    }),
  );
});

it('leaves no sound of a phone that starts to record after it was given up', () => {
  const { promise: answer, resolve: starts } = Promise.withResolvers<void>();
  const files = new Set<string>();
  let recording: string | null = null;
  plugInPhone({
    start: async ({ id }) => {
      await answer;
      files.add(id);
      recording = id;
    },
    stop: async () => {
      recording = null;
    },
    status: async ({ id }) => ({
      frames: 0,
      state: recording === id ? 'Recording' : 'Stopped',
      wave: { from: 0, peaks: [] },
    }),
    remove: async ({ id }) => {
      if (recording === id) throw new Error('Stop the recording first.');
      files.delete(id);
    },
  });
  return atOnce(
    Effect.gen(function* () {
      const starting = yield* startsToRecord;
      yield* settle;
      yield* Fiber.interrupt(starting);
      starts();
      yield* settle;
      expect(recording).toBeNull();
      expect(files.size).toBe(0);
    }),
  );
});

it('leaves the next recording alone when the one given up starts late', () => {
  const { promise: answer, resolve: starts } = Promise.withResolvers<void>();
  let recording: string | null = null;
  let isFirst = true;
  plugInPhone({
    start: async ({ id }) => {
      if (isFirst) {
        isFirst = false;
        return answer;
      }
      recording = id;
    },
    stop: async () => {
      recording = null;
    },
    status: async ({ id }) => ({
      frames: recording === id ? 160 : 0,
      state: recording === id ? 'Recording' : 'Stopped',
      wave: { from: 0, peaks: [] },
    }),
  });
  return atOnce(
    Effect.gen(function* () {
      const starting = yield* startsToRecord;
      yield* settle;
      yield* Fiber.interrupt(starting);
      const { id } = yield* (yield* Voice).record(ADA);
      starts();
      yield* settle;
      expect(recording).toBe(id);
    }),
  );
});

it('fails in time on a phone that answers nothing any more, each time it is asked', () => {
  plugInPhone({
    start: neverAnswers,
    stop: neverAnswers,
    status: neverAnswers,
    remove: neverAnswers,
  });
  return atOnce(
    Effect.gen(function* () {
      const { record } = yield* Voice;
      for (let time = 0; time < 2; time++) {
        const starting = yield* Effect.forkChild(Effect.flip(record(ADA)), {
          startImmediately: true,
        });
        yield* pass('20 seconds');
        yield* pass('2 seconds');
        expect(starting.pollUnsafe()).toMatchObject({
          _tag: 'Success',
          value: NOT_STARTED,
        });
      }
    }),
  );
});

it('can be cancelled, and gives up, while something else has its turn', () => {
  const now = {
    frames: 160,
    state: 'Recording',
    wave: { from: 0, peaks: [] },
  } as const;
  const { promise: answer, resolve: answers } =
    Promise.withResolvers<typeof now>();
  let isStuck = false;
  plugInPhone({ status: () => (isStuck ? answer : Promise.resolve(now)) });
  return atOnce(
    Effect.gen(function* () {
      const { record } = yield* Voice;
      yield* record(ADA);
      isStuck = true;
      yield* pass('80 millis');
      const cancelled = yield* startsToRecord;
      yield* settle;
      cancelled.interruptUnsafe();
      yield* settle;
      expect(cancelled.pollUnsafe()).toBeDefined();
      const waiting = yield* startsToRecord;
      yield* pass('8 seconds');
      expect(waiting.pollUnsafe()).toBeDefined();
      isStuck = false;
      answers(now);
    }),
  );
});

it('fails to stop in time on a phone that no longer answers, keeps its words, and ends once it answers again', () => {
  const hello = { text: 'hello', atMs: 100, endMs: 600 };
  let isStuck = false;
  let state: 'Recording' | 'Stopped' = 'Recording';
  const unlessStuck = <A>(answer: A) =>
    isStuck ? neverAnswers() : Promise.resolve(answer);
  plugInPhone({
    status: () =>
      unlessStuck({ frames: 16000, state, wave: { from: 0, peaks: [] } }),
    stop: () => {
      state = 'Stopped';
      return unlessStuck(undefined);
    },
    hear: async ({ isFirst }) => ({
      words: isFirst ? [hello] : [],
      draft: [],
    }),
  });
  return atOnce(
    Effect.gen(function* () {
      const note = yield* (yield* Voice).record(ADA);
      yield* pass('80 millis');
      isStuck = true;
      yield* pass('80 millis');
      const stopping = yield* Effect.forkChild(Effect.flip(note.stop), {
        startImmediately: true,
      });
      yield* pass('2 seconds');
      yield* pass('2 seconds');
      expect(stopping.pollUnsafe()).toMatchObject({
        _tag: 'Success',
        value: { reason: 'Failed', why: 'The recorder did not answer.' },
      });
      const now = Option.getOrThrow(yield* Stream.runHead(note.changes));
      expect(now.words).toEqual([hello]);
      isStuck = false;
      const ending = yield* Effect.forkChild(last(note.changes), {
        startImmediately: true,
      });
      for (let step = 0; step < 4; step++) yield* pass('2 seconds');
      expect(ending.pollUnsafe()).toMatchObject({
        _tag: 'Success',
        value: { ms: 1000, words: [hello] },
      });
    }),
  );
});

it('gives the person 20 seconds to allow the microphone', () => {
  plugInPhone({ start: neverAnswers });
  return atOnce(
    Effect.gen(function* () {
      const starting = yield* startsToRecord;
      yield* pass('19 seconds');
      expect(starting.pollUnsafe()).toBeUndefined();
      yield* pass('1 second');
      expect(starting.pollUnsafe()).toBeDefined();
    }),
  );
});

it('stops a browser once when it gives no sound, so the next Talk does not wait', () =>
  atOnce(
    Effect.gen(function* () {
      const { record } = yield* Voice;
      microphone.givesNoSound();
      const starting = yield* startsToRecord;
      yield* pass('8 seconds');
      expect(starting.pollUnsafe()).toBeDefined();
      expect(microphone.flushes()).toBe(1);
      microphone.givesSound();
      yield* record(ADA);
    }),
  ));

it('does not record while another tab does', () =>
  run(
    Effect.gen(function* () {
      microphone.isInAnotherTab();
      const { record } = yield* Voice;
      expect((yield* Effect.flip(record(ADA))).reason).toBe('Busy');
    }),
  ));

it('leaves no sound or words of an owner who is not kept, but what another tab records', () => {
  const rows = (store: 'notes' | 'samples' | 'transcripts') =>
    Effect.promise(() => transaction(store, (kept) => kept.count()));
  return run(
    Effect.gen(function* () {
      const { notes } = yield* Voice;
      yield* keep('over', { ...ADA, state: 'Stopped' }, new Int16Array(8));
      yield* keep('live', { ...ADA, state: 'Recording' }, new Int16Array(8));
      yield* Effect.promise(() =>
        transaction(
          'transcripts',
          (store) => store.put({ frames: 8, words: [] }, 'over'),
          'readwrite',
        ),
      );
      microphone.isInAnotherTab();
      yield* notes.keepOnly([]);
      expect(yield* rows('notes')).toBe(1);
      expect(yield* rows('samples')).toBe(1);
      expect(yield* rows('transcripts')).toBe(0);
      expect((yield* notes.list).map(({ id }) => id)).toEqual(['live']);
    }),
  );
});

it('recovers committed samples after a crash without moving audio past a missing block', () => {
  const marks = [
    { id: 'pin', atMs: 64, label: 'Point', metadata: { x: 0.5, y: 0.2 } },
  ];
  return run(
    Effect.gen(function* () {
      const id = crypto.randomUUID();
      const kept = { state: 'Recording', frames: 0, marks };
      yield* keep(id, kept, new Int16Array(512).fill(11));
      yield* keep(id, kept, new Int16Array([22, 33]), 1024);
      const { notes } = yield* Voice;
      expect(yield* notes.list).toMatchObject([
        { id, state: 'Interrupted', ms: 1026 / 16, marks },
      ]);
      const { url } = yield* notes.playback(id);
      const wav = yield* Effect.promise(
        async () => new DataView(await (await fetch(url)).arrayBuffer()),
      );
      URL.revokeObjectURL(url);
      const sample = (frame: number) => wav.getInt16(44 + frame * 2, true);
      expect(wav.getUint32(24, true)).toBe(16000);
      expect([511, 512, 1023, 1024, 1025].map(sample)).toEqual([
        11, 0, 0, 22, 33,
      ]);
      yield* notes.remove(id);
      expect(yield* notes.list).toEqual([]);
    }),
  );
});

it('writes down what a saved note still misses, and after a failure when asked again', () => {
  const word = { text: 'sky', atMs: 120, endMs: 260 };
  let breaks = true;
  const sent: Heard[] = [];
  listenInPage((heard) => {
    if (breaks) return { error: 'The speech model could not be downloaded.' };
    sent.push(heard);
    return {
      words: heard.isFirst ? [{ text: 'later', atMs: 800, endMs: 900 }] : [],
      draft: [],
    };
  });
  return run(
    Effect.gen(function* () {
      const id = crypto.randomUUID();
      yield* keep(
        id,
        { state: 'Stopped', frames: 32000 },
        new Int16Array(32000),
      );
      yield* Effect.promise(() =>
        transaction(
          'transcripts',
          (store) => store.put({ frames: 16000, words: [word] }, id),
          'readwrite',
        ),
      );
      const { notes } = yield* Voice;
      const broken = yield* last(notes.write(id));
      expect(broken).toMatchObject({
        words: [word],
        problem: 'The speech model could not be downloaded.',
      });
      breaks = false;
      const written = yield* last(notes.write(id));
      expect(written).toMatchObject({
        problem: null,
        words: [word, { text: 'later', atMs: 1800, endMs: 1900 }],
      });
      expect(sent.map(({ pcm }) => pcm.length)).toEqual([16000]);
      yield* last(notes.write(id));
      expect(sent).toHaveLength(1);
      expect(yield* Stream.runCollect(notes.write('gone'))).toEqual([]);
    }),
  );
});

it('goes on in the page from the last settled word when the phone stops listening', () => {
  const asked: Part[] = [];
  let frames = 16000;
  let state: 'Recording' | 'Stopped' = 'Recording';
  const plugin: VoicePlugin = {
    start: async () => {},
    pause: async () => {},
    resume: async () => {},
    stop: async () => {
      state = 'Stopped';
    },
    status: async () => ({ frames, state, wave: { from: 0, peaks: [] } }),
    read: async ({ length }) => ({
      data: Buffer.from(new Int16Array(length).buffer).toString('base64'),
    }),
    remove: async () => {},
    warm: async () => {},
    close: async () => {},
    addListener: async () => ({ remove: async () => {} }),
    hear: async (part) => {
      asked.push(part);
      if (asked.length === 2) throw new Error('The model is gone');
      return { words: [{ text: 'first', atMs: 0, endMs: 500 }], draft: [] };
    },
  };
  native.plugin = plugin;
  native.platform = 'IosApp';
  const inPage: number[] = [];
  listenInPage(({ pcm }) => {
    inPage.push(pcm.length);
    return { words: [{ text: 'second', atMs: 100, endMs: 900 }], draft: [] };
  });
  return run(
    Effect.gen(function* () {
      const note = yield* (yield* Voice).record(ADA);
      yield* until(note, ({ words }) => words.length === 1);
      expect(inPage).toEqual([]);
      frames = 32000;
      yield* note.stop;
      expect((yield* last(note.changes)).words).toEqual([
        { text: 'first', atMs: 0, endMs: 500 },
        { text: 'second', atMs: 600, endMs: 1400 },
      ]);
      expect(asked).toMatchObject([
        { from: 0, to: 16000, isFirst: true, isLast: false },
        { from: 16000, to: 32000, isFirst: false, isLast: true },
      ]);
      expect(inPage).toEqual([24000]);
    }),
  );
});

it('anchors a stroke and a moment to the sound that was captured, a pause left out', () => {
  listenInPage(() => ({ words: [], draft: [] }));
  return run(
    Effect.gen(function* () {
      const { record, notes } = yield* Voice;
      const note = yield* record(ADA);
      microphone.hears(512);
      yield* note.pause;
      yield* note.resume;
      const stroke = yield* note.beginMark;
      microphone.hears(1024);
      yield* stroke.end('Path', { points: [0.5] });
      microphone.hears(512);
      yield* (yield* note.beginMark).point('Pin', { x: 1 });
      yield* note.stop;
      const [kept] = yield* notes.list;
      expect(kept?.marks).toMatchObject([
        { label: 'Path', atMs: 32, endMs: 96, metadata: { points: [0.5] } },
        { label: 'Pin', atMs: 128 },
      ]);
    }),
  );
});
