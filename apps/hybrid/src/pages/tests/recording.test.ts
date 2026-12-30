import { Transcription } from '../../../plugins/transcription/index.ts';
import 'fake-indexeddb/auto';
import { Effect, Stream } from 'effect';
import { expect, it } from 'vitest';
import {
  AudioRecorder,
  transaction,
  type Recording,
} from '../../../plugins/audio-recorder/index.ts';
import { timeline, words } from '../../../plugins/transcription/timeline.ts';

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
  const speech = words(
    [
      { text: ' A', timestamp: [0, 0.5] },
      { text: ' line', timestamp: [0.5, null] },
    ],
    4000,
    3000,
  );
  const items = timeline(speech, marks);
  expect(
    items.map((item) => (item._tag === 'Marker' ? item.id : item.text)),
  ).toEqual(['0', 'A', '1', '2', 'line', '3']);
  expect(items[2]).toMatchObject({ atMs: 4125, metadata });
  expect(items[1]).toMatchObject({ atMs: 4000, endMs: 4500 });
  expect(items[4]).toMatchObject({ atMs: 4500, endMs: null });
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
      const url = yield* recorder.playback(id);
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
    (s) => s.put({ frames: 16000, words: [word] }, id),
    'readwrite',
  );
  await Effect.runPromise(
    Effect.gen(function* () {
      const speech = yield* Transcription;
      const results = yield* Stream.runCollect(speech.transcribe(r));
      expect(results.map((item) => item.complete)).toEqual([false, true]);
      const saved = yield* speech.read(r);
      expect(saved.frames).toBe(r.frames);
      expect(saved.items).toEqual([
        { _tag: 'Word', ...word },
        { _tag: 'Marker', ...r.markers[0] },
      ]);
    }).pipe(Effect.provide(Transcription.layer)),
  );
  await transaction('transcripts', (s) => s.delete(id), 'readwrite');
});
