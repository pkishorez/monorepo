import type { Said, SpokenWord } from '../../contract/index.ts';
import type { Reply, Request } from './messages.ts';
import { models } from './models.ts';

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

const why = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

async function start(program: string) {
  const code = await (await fetch(program)).arrayBuffer();
  const { instance } = await WebAssembly.instantiate(code, {
    env: { now: () => performance.now() / 1000 },
  });
  return instance.exports as unknown as Exports;
}

async function load(program: string) {
  const [run, { asr: asrModel, vad: vadModel }] = await Promise.all([
    start(program),
    models((preparing) => reply({ preparing })),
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
  const [asr, vad] = [place(asrModel), place(vadModel)];
  const loaded = made(
    run.tinyasr_load(
      asr,
      asrModel.length,
      vad,
      vadModel.length,
      reason,
      REASON,
    ),
  );
  run.tinyasr_dealloc(asr, asrModel.length);
  run.tinyasr_dealloc(vad, vadModel.length);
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
  timed.map(({ text, start, end }): SpokenWord => ({
    text,
    atMs: start * 1000,
    endMs: end * 1000,
  }));

let loading: ReturnType<typeof load> | undefined;
let session: number | undefined;
let draft: Said['draft'] = [];

async function hear({
  pcm,
  isFirst,
  isLast,
}: Exclude<Request, { program: string }>) {
  const model = await loading;
  if (!model) throw new Error('No program before this');
  if (isFirst) {
    if (session) model.free(session);
    session = model.open();
    draft = [];
  }
  if (!session) throw new Error('No audio before this');
  const events = pcm.length ? model.push(session, pcm) : [];
  if (isLast) {
    events.push(...model.finish(session));
    session = undefined;
  }
  const partial = events.findLast((event) => event.type === 'partial');
  if (partial) draft = words([...partial.open, ...partial.tail]);
  return {
    words: events.flatMap((event) =>
      event.type === 'commit' ? words(event.words) : [],
    ),
    draft: isLast ? [] : draft,
  };
}

self.onmessage = async ({ data }: MessageEvent<Request>) => {
  try {
    if ('program' in data) await (loading = load(data.program));
    else reply(await hear(data));
  } catch (error) {
    reply({ error: why(error) });
  }
};
