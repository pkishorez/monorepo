import { Transcription } from '../../../plugins/transcription/index.ts';
import 'fake-indexeddb/auto';
import { Effect, Option, Stream } from 'effect';
import { afterEach, expect, it, vi } from 'vitest';
import {
  AudioRecorder,
  transaction,
  type Recording,
} from '../../../plugins/audio-recorder/index.ts';
import type { Part } from '../../../plugins/transcription/engine.ts';
import type { Sound } from '../../../plugins/transcription/tiny-asr/index.ts';
import { timeline } from '../../../plugins/transcription/timeline.ts';

const apple = vi.hoisted(() => ({
  plugin: undefined as object | undefined,
}));
vi.mock('@kestack/web-platform/plugins', async (load) => ({
  ...(await load<object>()),
  nativePlugin: () => Option.fromUndefinedOr(apple.plugin),
}));

const recording = (frames: number, state: Recording['state']): Recording => ({
  id: crypto.randomUUID(),
  created: 1,
  state,
  frames,
  markers: [],
});
const texts = (words: readonly { text: string }[]) => words.map((w) => w.text);

function listenInPage(answer: (sound: Sound) => object) {
  vi.stubGlobal(
    'Worker',
    class {
      onmessage = vi.fn<(event: { data: unknown }) => void>();
      postMessage(sound: Sound) {
        const data = answer(sound);
        queueMicrotask(() => this.onmessage({ data }));
      }
      terminate() {}
    },
  );
}
afterEach(() => {
  apple.plugin = undefined;
  vi.unstubAllGlobals();
});

it('keeps actions inside words, simultaneous actions and trailing silence on the same recording clock', () => {
  const metadata = {
    kind: 'stroke',
    points: [
      [0.2, 0.8],
      [0.6, 0.4],
    ],
  };
  const marks = [4000, 4125, 4125, 7000].map((atMs, i) => ({
    id: String(i),
    atMs,
    label: 'Draw',
    metadata,
  }));
  const speech = [
    { text: 'A', atMs: 4000, endMs: 4500 },
    { text: 'line', atMs: 4500, endMs: 7000 },
  ];
  const items = timeline(speech, marks);
  expect(
    items.map((item) => (item._tag === 'Marker' ? item.id : item.text)),
  ).toEqual(['0', 'A', '1', '2', 'line', '3']);
  expect(items[2]).toMatchObject({ atMs: 4125, metadata });
  expect(items[1]).toMatchObject({ atMs: 4000, endMs: 4500 });
  expect(items[4]).toMatchObject({ atMs: 4500, endMs: 7000 });
  expect(timeline([], marks).map((item) => item.atMs)).toEqual([
    4000, 4125, 4125, 7000,
  ]);
});

it('recovers committed samples after a crash without moving audio past a missing block', async () => {
  const id = crypto.randomUUID();
  const r: Recording = {
    id,
    created: 1,
    state: 'recording',
    frames: 0,
    markers: [
      { id: 'pin', atMs: 64, label: 'Point', metadata: { x: 0.5, y: 0.2 } },
    ],
  };
  await transaction('recordings', (s) => s.put(r, id), 'readwrite');
  await transaction(
    'samples',
    (s) => s.put(new Int16Array(512).fill(11), [id, 0]),
    'readwrite',
  );
  await transaction(
    'samples',
    (s) => s.put(new Int16Array([22, 33]), [id, 1024]),
    'readwrite',
  );
  await Effect.runPromise(
    Effect.gen(function* () {
      const recorder = yield* AudioRecorder;
      const [recovered] = yield* recorder.list;
      expect(recovered).toMatchObject({
        id,
        state: 'interrupted',
        frames: 1026,
        markers: r.markers,
      });
      const data = yield* recorder.samples(id, 511, 515);
      expect(data[0]).toBe(11);
      expect(data.slice(1, 513).every((n) => n === 0)).toBe(true);
      expect(data.slice(513)).toEqual(new Int16Array([22, 33]));
      const { url } = yield* recorder.playback(id);
      const wav = yield* Effect.promise(
        async () => new DataView(await (await fetch(url)).arrayBuffer()),
      );
      URL.revokeObjectURL(url);
      expect(wav.getUint32(24, true)).toBe(16000);
      expect(wav.getInt16(44 + 1024 * 2, true)).toBe(22);
      yield* recorder.remove(id);
      expect(yield* recorder.list).toEqual([]);
    }).pipe(Effect.provide(AudioRecorder.layer)),
  );
});

it('streams the remaining audio after a checkpoint and keeps markers even when no speech follows', async () => {
  const id = crypto.randomUUID();
  const r: Recording = {
    id,
    created: 1,
    state: 'stopped',
    frames: 16 * 16000,
    markers: [
      { id: 'gesture', atMs: 15500, label: 'Tap', metadata: { target: 'sky' } },
    ],
  };
  const word = { text: 'sky', atMs: 120, endMs: 260 };
  await transaction(
    'transcripts',
    (s) => s.put({ frames: 16000, words: [word], draft: [], heard: 16000 }, id),
    'readwrite',
  );
  listenInPage(({ first, last }) => ({
    words: first ? [{ text: 'later', atMs: 8000, endMs: 9024 }] : [],
    draft: last ? [] : [{ text: 'dra', atMs: 9100, endMs: 9200 }],
  }));
  await Effect.runPromise(
    Effect.gen(function* () {
      const speech = yield* Transcription;
      const results = yield* Stream.runCollect(speech.transcribe(r));
      expect(results.at(-1)?.complete).toBe(true);
      const saved = yield* speech.read(r);
      expect(saved.frames).toBe(r.frames);
      expect(saved.items).toEqual([
        { _tag: 'Word', ...word },
        { _tag: 'Word', text: 'later', atMs: 9000, endMs: 10024 },
        { _tag: 'Marker', ...r.markers[0] },
      ]);
    }).pipe(Effect.provide(Transcription.layer)),
  );
  await transaction('transcripts', (s) => s.delete(id), 'readwrite');
});

it('gives the listener each part of a growing recording once, and after a restart only what has no settled words', async () => {
  const r = recording(16000, 'recording');
  const sent: unknown[] = [];
  listenInPage(({ pcm, first, last }) => {
    sent.push([pcm.length, first, last]);
    return {
      words: sent.length === 2 ? [{ text: 'one', atMs: 0, endMs: 500 }] : [],
      draft: [],
    };
  });
  await Effect.runPromise(
    Effect.gen(function* () {
      const speech = yield* Transcription;
      yield* speech.advance(r);
      yield* speech.advance({ ...r, frames: 24000 });
      speech.close();
      yield* speech.advance({ ...r, frames: 32000 });
    }).pipe(Effect.provide(Transcription.layer)),
  );
  expect(sent).toEqual([
    [16000, true, false],
    [8000, false, false],
    [24000, true, false],
  ]);
});

it('settles the last words at a pause, and goes on after it', async () => {
  const r = recording(16000, 'recording');
  listenInPage(({ last }) => {
    const said = [{ text: 'hello', atMs: 100, endMs: 600 }];
    return last ? { words: said, draft: [] } : { words: [], draft: said };
  });
  const [talking, paused, resumed] = await Effect.runPromise(
    Effect.gen(function* () {
      const speech = yield* Transcription;
      return [
        yield* speech.advance(r),
        yield* speech.advance({ ...r, state: 'paused' }),
        yield* speech.advance({ ...r, frames: 32000 }),
      ] as const;
    }).pipe(Effect.provide(Transcription.layer)),
  );
  expect(texts(talking.draft)).toEqual(['hello']);
  expect(paused).toMatchObject({ frames: 16000, draft: [] });
  expect(texts(paused.words)).toEqual(['hello']);
  expect(resumed.draft).toEqual([{ text: 'hello', atMs: 1100, endMs: 1600 }]);
});

it('goes on in the page from the last settled word when the iPhone stops listening', async () => {
  const r = recording(16000, 'recording');
  const asked: Part[] = [];
  apple.plugin = {
    addListener: async () => {},
    warm: async () => {},
    close: async () => {},
    hear: async (part: Part) => {
      asked.push(part);
      if (asked.length === 2) throw new Error('The model is gone');
      return { words: [{ text: 'first', atMs: 0, endMs: 500 }], draft: [] };
    },
  };
  const page: number[] = [];
  listenInPage(({ pcm }) => {
    page.push(pcm.length);
    return { words: [{ text: 'second', atMs: 100, endMs: 900 }], draft: [] };
  });
  await Effect.runPromise(
    Effect.gen(function* () {
      const speech = yield* Transcription;
      yield* speech.advance(r);
      expect(page).toEqual([]);
      const { words } = yield* speech.advance({ ...r, frames: 32000 });
      expect(words).toEqual([
        { text: 'first', atMs: 0, endMs: 500 },
        { text: 'second', atMs: 600, endMs: 1400 },
      ]);
    }).pipe(Effect.provide(Transcription.layer)),
  );
  expect(asked).toMatchObject([
    { id: r.id, from: 0, to: 16000, first: true },
    { id: r.id, from: 16000, to: 32000, first: false },
  ]);
  expect(page).toEqual([24000]);
});

it('anchors a stroke to captured frames and restores both its path and a separate bookmark', async () => {
  const port = {
    onmessage: vi.fn<(event: { data: Int16Array | null }) => void>(),
    postMessage: () => port.onmessage({ data: null }),
  };
  const block = () => port.onmessage({ data: new Int16Array(512) });
  const track = { stop: () => {} };
  vi.stubGlobal('navigator', {
    mediaDevices: {
      getUserMedia: async () => ({
        getTracks: () => [track],
        getAudioTracks: () => [track],
      }),
    },
  });
  vi.stubGlobal(
    'AudioContext',
    class {
      state = 'running';
      audioWorklet = { addModule: async () => {} };
      createMediaStreamSource() {
        return { connect: (node: unknown) => node };
      }
      async suspend() {
        this.state = 'suspended';
      }
      async resume() {
        this.state = 'running';
      }
      async close() {
        this.state = 'closed';
      }
    },
  );
  vi.stubGlobal(
    'AudioWorkletNode',
    class {
      port = port;
      connect() {}
    },
  );
  try {
    const saved = await Effect.runPromise(
      Effect.gen(function* () {
        const recorder = yield* AudioRecorder;
        yield* recorder.start;
        block();
        yield* recorder.pause;
        yield* recorder.resume;
        const pen = yield* recorder.beginMarker('Path', {});
        block();
        block();
        yield* pen.update({
          kind: 'stroke',
          points: [{ x: 0.4, y: 0.2, fraction: 0.5 }],
        });
        const range = yield* pen.end;
        expect(range).toMatchObject({ atMs: 32, endMs: 96 });
        expect(yield* Effect.flip(pen.end)).toBeInstanceOf(Error);
        block();
        yield* recorder.addMarker('Pin', { x: 1, y: 0 });
        return yield* recorder.stop;
      }).pipe(Effect.provide(AudioRecorder.layer)),
    );
    await Effect.runPromise(
      Effect.gen(function* () {
        const recorder = yield* AudioRecorder;
        const [restored] = yield* recorder.list;
        expect(restored?.markers).toEqual(saved.markers);
        expect(restored?.markers).toMatchObject([
          { atMs: 32, endMs: 96, metadata: { points: [{ fraction: 0.5 }] } },
          { atMs: 128 },
        ]);
        yield* recorder.remove(saved.id);
      }).pipe(Effect.provide(AudioRecorder.layer)),
    );
  } finally {
    vi.unstubAllGlobals();
  }
});
