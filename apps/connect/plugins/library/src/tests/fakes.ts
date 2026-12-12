import { Deferred, Effect, Layer, Stream } from 'effect';
import { Plugin } from '@kestack/connect-plugin/server';
import type { Word } from '../server/edit/index.ts';
import {
  DownloadFailed,
  Downloader,
  Ears,
  Judge,
  JudgeAway,
  PageAway,
  Pages,
  type Probe,
  Setup,
  SOUND_RATE,
  SpeechFailed,
  type Tool,
  WorkFailed,
  Workshop,
} from '../server/services.ts';

export interface Tools {
  missing: ReadonlyArray<Tool>;
  failing: ReadonlyMap<string, string>;
  held: Deferred.Deferred<void> | null;
  readonly asked: Array<string>;
  languages: ReadonlyMap<string, string>;
  modelReady: boolean;
  speech: string | null;
  claude: string | null;
  cutting: Deferred.Deferred<void> | null;
  cutFails: string | null;
  silent: boolean;
  noSound: boolean;
  tight: boolean;
  summing: Deferred.Deferred<void> | null;
  breaks: boolean;
  readonly prompts: Array<string>;
  readonly rendered: Array<{ readonly file: string; readonly kept: number }>;
  pages: string | null;
}

export const tools = (given: Partial<Tools> = {}): Tools => ({
  missing: [],
  failing: new Map(),
  held: null,
  asked: [],
  languages: new Map(),
  modelReady: true,
  speech: null,
  claude: null,
  cutting: null,
  cutFails: null,
  silent: false,
  noSound: false,
  tight: false,
  summing: null,
  breaks: false,
  prompts: [],
  rendered: [],
  pages: null,
  ...given,
});

const TITLES: Readonly<Record<string, string>> = {
  'https://www.youtube.com/watch?v=dQw4w9WgXcQ': 'A video worth watching',
};

const PAGES: Readonly<
  Record<string, { readonly title: string; readonly about: string }>
> = {
  'https://example.com/post': {
    title: 'A post worth reading',
    about: 'Why links are worth keeping.',
  },
};

const PAGE_BLOCKS = [
  { kind: 'heading', text: 'Keep the link' },
  { kind: 'text', text: 'A link kept is a link found again. '.repeat(20) },
  { kind: 'item', text: 'Read it later.' },
] as const;

export const bytesOf = (url: string) =>
  new TextEncoder().encode(`the video at ${url}`);

const SCRIPT = [
  'Welcome to the talk about trimming videos.',
  'Um today we look at how pauses get shorter.',
  'This part is brought to you by our sponsor, a tidy VPN.',
  'Use the code TALK for a month free.',
  'Uh so pauses shrink but breaths stay.',
  'That is the end, thanks for watching.',
];

const WORD = 0.32;
const SPACE = 0.08;
const PAUSE = 1.6;
const LEAD = 1;

const spoken = (script: ReadonlyArray<string>, pause: number) => {
  const words: Array<Word> = [];
  let at = LEAD;
  for (const sentence of script) {
    for (const text of sentence.split(' ')) {
      words.push({ text, start: at, end: at + WORD });
      at += WORD + SPACE;
    }
    at += pause;
  }
  return words;
};

export const TALK = spoken(SCRIPT, PAUSE);

const TIGHT_TALK = spoken(
  SCRIPT.filter((line) => !/sponsor|code TALK/.test(line)).map((line) =>
    line.replace(/^(Um|Uh) /, ''),
  ),
  0.5,
);

export const TALK_LENGTH = TALK.at(-1)!.end + LEAD;

const lengthOf = (talk: ReadonlyArray<Word>) => talk.at(-1)!.end + LEAD / 2;

const talkSound = (talk: ReadonlyArray<Word>, length: number) => {
  const pcm = new Int16Array(Math.ceil(length * SOUND_RATE));
  let seed = 7;
  for (let i = 0; i < pcm.length; i++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    pcm[i] = Math.round(((seed / 0x7fffffff) * 2 - 1) * 30);
  }
  for (const word of talk) {
    const from = Math.round(word.start * SOUND_RATE);
    const to = Math.round(word.end * SOUND_RATE);
    for (let i = from; i < to && i < pcm.length; i++)
      pcm[i] = Math.round(
        Math.sin((2 * Math.PI * 190 * i) / SOUND_RATE) * 9000,
      );
  }
  return pcm;
};

const PROBE: Probe = {
  duration: TALK_LENGTH,
  fps: 30,
  videoStart: 0,
  audioStart: 0,
  bitrate: 2_000_000,
  soundBitrate: 128_000,
  sampleRate: 48_000,
  channels: 2,
  hasSound: true,
  videoDuration: TALK_LENGTH,
  audioDuration: TALK_LENGTH,
};

const numbered = (prompt: string) =>
  Array.from(prompt.matchAll(/^\[(\d+)\] \S+ (.*)$/gm), (found) => ({
    n: Number(found[1]),
    text: found[2]!,
  }));

const answer = (prompt: string) => {
  const lines = numbered(prompt);
  if (prompt.includes('<cut-rules>')) {
    const ads = lines.filter(({ text }) => /sponsor|code TALK/i.test(text));
    return JSON.stringify({
      cuts:
        ads.length === 0
          ? []
          : [
              {
                from: lines.at(-1)!.n,
                to: lines.at(-1)!.n,
                kind: 'filler-talk',
                strength: 'normal',
                reason: 'sign-off',
              },
              {
                from: ads[0]!.n,
                to: ads.at(-1)!.n,
                kind: 'ad',
                strength: 'light',
                reason: 'sponsor read for a VPN',
              },
            ],
    });
  }
  if (prompt.includes('<page>'))
    return JSON.stringify({
      overview: 'A short post on why links are worth keeping.',
      points: ['Keep the link.', 'Read it later.'],
    });
  return JSON.stringify({
    overview:
      'A short talk on trimming videos so pauses shrink and breaths stay.',
    points: [
      { text: 'Long pauses get shorter.', sentence: Math.min(2, lines.length) },
    ],
    chapters: [
      { title: 'Welcome', sentence: 1 },
      { title: 'Pauses', sentence: Math.min(2, lines.length) },
    ],
  });
};

const editing = (state: Tools) => {
  const talk = () => (state.tight ? TIGHT_TALK : TALK);
  const length = () => (state.tight ? lengthOf(TIGHT_TALK) : TALK_LENGTH);
  return Layer.mergeAll(
    Layer.effect(
      Workshop,
      Effect.map(Plugin.files, (files) => ({
        probe: () =>
          Effect.sync(() => ({
            ...PROBE,
            duration: length(),
            hasSound: !state.noSound,
          })),
        sound: (_file, progress) =>
          Effect.gen(function* () {
            yield* progress(0.5);
            yield* progress(1);
            return state.silent
              ? new Int16Array(SOUND_RATE * 4)
              : talkSound(talk(), length());
          }),
        render: (job, progress) =>
          Effect.gen(function* () {
            yield* progress(0.3);
            if (state.cutting !== null) yield* Deferred.await(state.cutting);
            if (state.cutFails !== null)
              return yield* new WorkFailed({ why: state.cutFails });
            yield* progress(0.9);
            const bytes = new TextEncoder().encode(`trimmed ${job.file}`);
            yield* Effect.mapError(
              files.write(job.out, bytes),
              ({ why }) => new WorkFailed({ why }),
            );
            state.rendered.push({ file: job.file, kept: job.plan.kept.length });
            return {
              size: bytes.length,
              probe: { ...PROBE, duration: job.plan.length },
            };
          }),
      })),
    ),
    Layer.succeed(Ears, {
      ready: Effect.sync(() => state.modelReady),
      install: (progress) =>
        Effect.gen(function* () {
          yield* progress(0.4);
          if (state.speech !== null)
            return yield* new SpeechFailed({ why: state.speech });
          yield* progress(1);
          state.modelReady = true;
        }),
      listen: Effect.sync(() => {
        let offset = 0;
        return {
          hear: (samples: Float32Array) =>
            Effect.sync(() => {
              const from = offset;
              const to = offset + samples.length / SOUND_RATE;
              offset = to;
              if (state.silent) return [];
              return talk()
                .filter((word) => word.start >= from && word.start < to)
                .map((word) => ({
                  text: word.text,
                  start: word.start - from,
                  end: word.end - from,
                }));
            }),
        };
      }),
    }),
    Layer.succeed(Judge, {
      ask: (prompt) =>
        Effect.gen(function* () {
          state.prompts.push(prompt);
          if (state.breaks) return yield* Effect.die(new Error('spawn E2BIG'));
          if (state.claude !== null)
            return yield* new JudgeAway({ why: state.claude });
          if (state.summing !== null && !prompt.includes('<cut-rules>'))
            yield* Deferred.await(state.summing);
          return answer(prompt);
        }),
    }),
  );
};

export const fakeTools = (state: Tools) =>
  Layer.mergeAll(
    Layer.succeed(Downloader, {
      info: (url) => {
        const why = state.failing.get(url);
        return why === undefined
          ? Effect.succeed({
              title: TITLES[url] ?? null,
              channel: 'Ada’s channel',
              duration: 212,
              thumbnail: 'https://i.example.com/thumb.jpg',
              parts: 2,
              language: state.languages.get(url) ?? 'en',
            })
          : Effect.fail(new DownloadFailed({ why }));
      },
      download: (url, { soundOnly }, progress) =>
        Effect.gen(function* () {
          state.asked.push(soundOnly ? `the sound of ${url}` : url);
          yield* progress(0.25);
          yield* progress(0.5);
          if (state.held !== null) yield* Deferred.await(state.held);
          yield* progress(1);
          const bytes = bytesOf(url);
          return { size: bytes.length, bytes: Stream.make(bytes) };
        }),
    }),
    Layer.succeed(Setup, {
      missing: Effect.sync(() => state.missing),
      install: (missing) => `brew install ${missing.join(' ')}`,
    }),
    Layer.succeed(Pages, {
      read: (url) =>
        state.pages !== null
          ? Effect.fail(new PageAway({ why: state.pages }))
          : Effect.succeed({
              title: PAGES[url]?.title ?? null,
              about: PAGES[url]?.about ?? null,
              picture: null,
              framed: true,
              why: null,
              blocks: PAGE_BLOCKS,
            }),
    }),
    editing(state),
  );
