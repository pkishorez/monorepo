import type { Word } from '../timeline.ts';
import type { Reply, Sound } from './index.ts';
import { saved } from './models.ts';
import plain from './tinyasr.wasm?url';
import relaxed from './tinyasr-relaxed.wasm?url';

interface Exports {
  memory: WebAssembly.Memory;
  tinyasr_alloc(size: number): number;
  tinyasr_dealloc(at: number, size: number): void;
  tinyasr_load(
    asr: number,
    asrSize: number,
    vad: number,
    vadSize: number,
    error: number,
    errorSize: number,
  ): number;
  tinyasr_clock(): number;
  tinyasr_session_new(
    models: number,
    language: number,
    clock: number,
    beam: number,
    lowCpu: number,
    error: number,
    errorSize: number,
  ): number;
  tinyasr_session_push(session: number, pcm: number, length: number): number;
  tinyasr_session_finish(session: number): number;
  tinyasr_session_free(session: number): void;
}
interface Timed {
  text: string;
  start: number;
  end: number;
}
type Heard =
  | { type: 'commit'; words: Timed[] }
  | { type: 'partial'; open: Timed[]; tail: Timed[] }
  | { type: 'eou' };

const REASON = 512;
const reply = (message: Reply) => self.postMessage(message);

async function program() {
  const get = async (url: string) => (await fetch(url)).arrayBuffer();
  const fast = await get(relaxed);
  const code = WebAssembly.validate(fast) ? fast : await get(plain);
  const instance = await WebAssembly.instantiate(
    await WebAssembly.compile(code),
    { env: { now: () => performance.now() / 1000 } },
  );
  return instance.exports as unknown as Exports;
}

async function load() {
  const [run, models] = await Promise.all([
    program(),
    saved((progress) => reply({ progress })),
  ]);
  const place = (bytes: Uint8Array) => {
    const at = run.tinyasr_alloc(bytes.length);
    new Uint8Array(run.memory.buffer, at).set(bytes);
    return at;
  };
  const text = (at: number) => {
    const bytes = new Uint8Array(run.memory.buffer, at);
    return new TextDecoder().decode(bytes.subarray(0, bytes.indexOf(0)));
  };
  const reason = place(new Uint8Array(REASON));
  const made = (at: number) => {
    if (!at) throw new Error(text(reason));
    return at;
  };
  const [asr, vad] = [place(models.asr), place(models.vad)];
  const loaded = made(
    run.tinyasr_load(
      asr,
      models.asr.length,
      vad,
      models.vad.length,
      reason,
      REASON,
    ),
  );
  run.tinyasr_dealloc(asr, models.asr.length);
  run.tinyasr_dealloc(vad, models.vad.length);
  const english = place(new TextEncoder().encode('en\0'));
  const heard = (at: number) => JSON.parse(text(at)) as Heard[];
  return {
    open: () =>
      made(
        run.tinyasr_session_new(
          loaded,
          english,
          run.tinyasr_clock(),
          1,
          0,
          reason,
          REASON,
        ),
      ),
    push(session: number, pcm: Int16Array) {
      const at = run.tinyasr_alloc(pcm.length * 4);
      const sound = new Float32Array(run.memory.buffer, at, pcm.length);
      for (let i = 0; i < pcm.length; i++) sound[i] = pcm[i]! / 32768;
      const events = heard(run.tinyasr_session_push(session, at, pcm.length));
      run.tinyasr_dealloc(at, pcm.length * 4);
      return events;
    },
    finish(session: number) {
      const events = heard(run.tinyasr_session_finish(session));
      run.tinyasr_session_free(session);
      return events;
    },
    free: run.tinyasr_session_free,
  };
}

const words = (timed: readonly Timed[]) =>
  timed.map(({ text, start, end }): Word => ({
    text,
    atMs: start * 1000,
    endMs: end * 1000,
  }));

const loading = load();
loading.catch((error: unknown) => reply({ error: String(error) }));
let session: number | undefined;
let draft: Word[] = [];

self.onmessage = async ({ data }: MessageEvent<Sound>) => {
  try {
    const { pcm, first, last } = data;
    const model = await loading;
    if (first) {
      if (session) model.free(session);
      session = model.open();
      draft = [];
    }
    if (!session) throw new Error('No audio before this');
    const events = pcm.length ? model.push(session, pcm) : [];
    if (last) {
      events.push(...model.finish(session));
      session = undefined;
    }
    const settled = events.flatMap((e) =>
      e.type === 'commit' ? words(e.words) : [],
    );
    const partial = events.findLast((e) => e.type === 'partial');
    if (partial) draft = words([...partial.open, ...partial.tail]);
    reply({ words: settled, draft: last ? [] : draft });
  } catch (error) {
    reply({ error: String(error) });
  }
};
