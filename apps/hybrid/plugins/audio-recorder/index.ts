import { Context, Effect, Layer, Schema } from 'effect';
import { capture, rate } from './capture.ts';
import { transaction } from './storage.ts';
import { loudest, peakSize } from './peaks.ts';
import { wav } from './wav.ts';

export const Marker = Schema.Struct({
  id: Schema.String,
  atMs: Schema.Number,
  endMs: Schema.optionalKey(Schema.Number),
  label: Schema.String,
  metadata: Schema.Json,
});
export const Recording = Schema.Struct({
  id: Schema.String,
  created: Schema.Number,
  frames: Schema.Number,
  state: Schema.Literals(['recording', 'paused', 'stopped', 'interrupted']),
  markers: Schema.Array(Marker),
});
export const active = (r: Recording) =>
  r.state === 'recording' || r.state === 'paused';
const save = (r: Recording) =>
  transaction('recordings', (s) => s.put(r, r.id), 'readwrite');
const read = (id: string) =>
  transaction('recordings', (s) => s.get(id)) as Promise<Recording | undefined>;
export { rate, transaction };
export { PEAK_MS } from './peaks.ts';
export { Point, strokeMetadata } from './markers.ts';

function make() {
  const input = capture();
  let current: Recording | undefined;
  let release: (() => void) | undefined;
  const reserve = async () => {
    if (!input.browser || !globalThis.navigator?.locks) return true;
    return new Promise<boolean>((resolve, reject) => {
      void navigator.locks
        .request('hybrid-recording', { ifAvailable: true }, (lock) => {
          if (!lock) {
            resolve(false);
            return;
          }
          return new Promise<void>((unlock) => {
            release = unlock;
            resolve(true);
          });
        })
        .catch(reject);
    });
  };
  const free = () => {
    release?.();
    release = undefined;
  };
  let tail = Promise.resolve();
  const run = <T>(action: () => Promise<T>) =>
    Effect.tryPromise({
      try: () => {
        const next = tail.then(action);
        tail = next.then(
          () => {},
          () => {},
        );
        return next;
      },
      catch: (error) =>
        new Error(error instanceof Error ? error.message : String(error)),
    });
  const requireActive = () => {
    if (!current) throw new Error('No active recording');
    return current;
  };
  const check = async (r: Recording, stopping = false) => {
    const status = await input.status({ id: r.id });
    const state =
      status.state === 'stopped' && !stopping && active(r)
        ? 'interrupted'
        : status.state;
    const next = { ...r, frames: status.frames, state };
    if (active(r)) current = active(next) ? next : undefined;
    try {
      if (state !== r.state) await save(next);
    } finally {
      if (!current) free();
    }
    return { recording: next, wave: status.wave };
  };
  const position = async () => {
    const { recording } = await check(requireActive());
    if (recording.state !== 'recording') throw new Error('Recording is paused');
    return { recording, ms: (recording.frames * 1000) / rate };
  };
  const append = async (recording: Recording, marker: Marker) => {
    const next = {
      ...recording,
      markers: [...recording.markers, marker].sort((a, b) => a.atMs - b.atMs),
    };
    await save(next);
    current = next;
    return marker;
  };
  const beginMarker = (label: string, initial: Schema.Json) =>
    run(async () => {
      const { recording, ms } = await position();
      const id = crypto.randomUUID();
      let metadata = structuredClone(initial);
      let ended = false;
      return {
        atMs: ms,
        update: (value: Schema.Json) =>
          Effect.sync(() => {
            metadata = structuredClone(value);
          }),
        point: run(async () => {
          const { recording: now } = await position();
          if (ended || now.id !== recording.id)
            throw new Error('Marker no longer active');
          ended = true;
          return append(now, { id, atMs: ms, label, metadata });
        }),
        end: run(async () => {
          const { recording: now, ms: end } = await position();
          if (ended || now.id !== recording.id)
            throw new Error('Marker no longer active');
          ended = true;
          return append(now, {
            id,
            atMs: ms,
            endMs: Math.max(ms, end),
            label,
            metadata,
          });
        }),
      };
    });
  return {
    list: run(async () => {
      const all = (await transaction('recordings', (s) =>
        s.getAll(),
      )) as Recording[];
      const recordings: Recording[] = [];
      for (const r of all) {
        if (!active(r)) {
          recordings.push(r);
          continue;
        }
        if (current?.id === r.id) {
          recordings.push((await check(current)).recording);
          continue;
        }
        if (input.browser && current) continue;
        if (!(await reserve())) continue;
        try {
          const latest = await read(r.id);
          if (latest)
            recordings.push(
              active(latest) ? (await check(latest)).recording : latest,
            );
        } finally {
          if (!current) free();
        }
      }
      return recordings.sort((a, b) => b.created - a.created);
    }),
    status: run(async () => (current ? check(current) : null)),
    start: run(async () => {
      if (current) throw new Error('Already recording');
      const r: Recording = {
        id: crypto.randomUUID(),
        state: 'recording',
        frames: 0,
        created: Date.now(),
        markers: [],
      };
      if (!(await reserve())) throw new Error('Recording in another tab');
      try {
        await save(r);
        await input.start({ id: r.id });
      } catch (error) {
        free();
        await transaction('recordings', (s) => s.delete(r.id), 'readwrite');
        throw error;
      }
      current = r;
      return r;
    }),
    beginMarker,
    addMarker: (label: string, metadata: Schema.Json) =>
      run(async () => {
        const { recording, ms } = await position();
        return append(recording, {
          id: crypto.randomUUID(),
          atMs: ms,
          label,
          metadata: structuredClone(metadata),
        });
      }),
    pause: run(async () => {
      const r = requireActive();
      await input.pause();
      return check(r);
    }),
    resume: run(async () => {
      const r = requireActive();
      await input.resume();
      return check(r);
    }),
    stop: run(async () => {
      const r = requireActive();
      await input.stop();
      return (await check(r, true)).recording;
    }),
    remove: (id: string) =>
      run(async () => {
        const stored = await read(id);
        if (current?.id === id || (stored && active(stored)))
          throw new Error('Stop recording first');
        await input.remove({ id });
        await transaction('transcripts', (s) => s.delete(id), 'readwrite');
        await transaction('recordings', (s) => s.delete(id), 'readwrite');
      }),
    samples: (id: string, start: number, length: number) =>
      Effect.tryPromise(() => input.read({ id, start, length })),
    playback: (id: string) =>
      Effect.tryPromise(async () => {
        const r = await read(id);
        if (!r || active(r)) throw new Error('Stop recording first');
        const parts: Int16Array<ArrayBuffer>[] = [];
        const size = peakSize(r.frames);
        const step = Math.floor((rate * 15) / size) * size;
        const peaks: number[] = [];
        for (let start = 0; start < r.frames; start += step) {
          const data = await input.read({
            id,
            start,
            length: Math.min(step, r.frames - start),
          });
          peaks.push(...loudest(data, size));
          parts.push(data.slice());
        }
        return {
          url: URL.createObjectURL(wav(parts, r.frames)),
          peaks,
        };
      }),
  };
}
export class AudioRecorder extends Context.Service<
  AudioRecorder,
  ReturnType<typeof make>
>()('Hybrid/AudioRecorder') {
  static readonly layer = Layer.sync(AudioRecorder, make);
}
export type Marker = typeof Marker.Type;
export type Recording = typeof Recording.Type;
export type { Wave } from './peaks.ts';
