import { Clock, Effect } from 'effect';
import { Plugin } from '@kestack/connect-plugin';
import { nextUlid } from '@kestack/std-toolkit/core';
import {
  type Cuts,
  type Detail,
  type Line,
  STEPS,
  type Strength,
  type Video,
  type VideoState,
  videoIdOf,
} from '../../contract/index.ts';
import { Disk } from '../services/disk/contract/index.ts';
import { videoTable } from './table.ts';

export interface SeedVideo {
  readonly url: string;
  readonly strength: Strength;
  readonly state: VideoState;
  readonly failure?: string;
}

const SECONDS = 40;

const SCRIPT = [
  'Hello and welcome back to the channel, everyone.',
  'Today we look at how rivers shape a valley.',
  'This video is sponsored by Acme VPN, use code RIVER.',
  'Water carries stone and sand down the slope.',
  'Over thousands of years the stone cuts deep.',
  'So the valley takes the shape of a V.',
  'Glaciers instead carve a wide valley shaped like a U.',
  'Thanks for watching, and remember to like and subscribe.',
  'Hello and welcome back to the channel, everyone.',
  'Today we look at how rivers shape a valley.',
];

const FULL: ReadonlyArray<Line> = SCRIPT.map((text, at) => ({
  start: at * 4,
  end: at * 4 + 3.42,
  text,
}));

const TRIMMED: ReadonlyArray<Line> = [
  { start: 0.13, end: 3.56, text: SCRIPT[1]! },
  { start: 3.8, end: 7.21, text: SCRIPT[3]! },
  { start: 7.47, end: 10.88, text: SCRIPT[4]! },
  { start: 11.13, end: 14.56, text: SCRIPT[5]! },
  { start: 14.8, end: 18.23, text: SCRIPT[6]! },
  { start: 18.5, end: 21.92, text: SCRIPT[9]! },
];

const GREETING = { kind: 'filler-talk', reason: 'a greeting' } as const;

const CUTS: Cuts = {
  kept: [
    { start: 3.87, end: 7.53 },
    { start: 11.87, end: 15.53 },
    { start: 15.87, end: 19.53 },
    { start: 19.87, end: 23.53 },
    { start: 23.87, end: 27.57 },
    { start: 35.87, end: 39.53 },
  ],
  removed: [
    { start: 0, end: 3.87, ...GREETING, text: SCRIPT[0]! },
    {
      start: 7.53,
      end: 11.87,
      kind: 'ad',
      reason: 'sponsor read for a VPN',
      text: SCRIPT[2]!,
    },
    { start: 15.53, end: 15.87, kind: 'silence' },
    { start: 19.53, end: 19.87, kind: 'silence' },
    { start: 23.53, end: 23.87, kind: 'silence' },
    {
      start: 27.57,
      end: 31.42,
      kind: 'ask',
      reason: 'asks to like and subscribe',
      text: SCRIPT[7]!,
    },
    { start: 31.42, end: 32, kind: 'silence' },
    { start: 32, end: 35.87, ...GREETING, text: SCRIPT[8]! },
    { start: 39.53, end: 40, kind: 'silence' },
  ],
};

const DETAIL: Omit<Detail, 'id' | 'updatedAt'> = {
  transcript: { full: FULL, trimmed: TRIMMED },
  summary: {
    overview:
      'The fake video Plugin wrote this summary without Claude. It says how rivers and glaciers shape valleys.',
    points: [
      {
        text: 'Rivers cut V-shaped valleys over thousands of years.',
        at: 0.13,
        atOriginal: 4,
      },
      {
        text: 'Glaciers carve wide U-shaped valleys.',
        at: 7.47,
        atOriginal: 16,
      },
    ],
    chapters: [
      { title: 'Rivers', at: 0.13, atOriginal: 4 },
      { title: 'Glaciers', at: 7.47, atOriginal: 16 },
    ],
  },
  cuts: CUTS,
};

const RESULT: NonNullable<Video['result']> = {
  duration: 22,
  removed: { silence: 2.07, fillers: 0, ads: 8.19, fillerTalk: 7.74 },
  cuts: 9,
};

type Said = readonly [step: string, text: string, label?: string];

const titleOf = (id: string) => `How rivers shape a valley (${id})`;

const made = (id: string): ReadonlyArray<Said> => [
  ['info', `"${titleOf(id)}", 0:40, 2 chapters`],
  ['download', '720p, 4 MB'],
  ['download', 'picture: 3 MB'],
  ['download', 'sound: 1 MB'],
  ['download', 'done in 2s'],
  ['audio', 'sound ready for listening, 10 pauses found'],
  ['transcribe', `[00:00:00] ${SCRIPT.slice(0, 2).join(' ')} This…`],
  ['transcribe', `[00:00:20] ${SCRIPT.slice(5, 7).join(' ')} Thanks…`],
  ['transcribe', '88 words in 2s'],
];

const cleanedUp: ReadonlyArray<Said> = [
  ['clean-up', 'Claude: reading 10 sentences for ads and filler talk…', 'ads'],
  ['clean-up', '5 pauses over 0.5 s → 2s removed', 'silence'],
  ['clean-up', "0 sounds that aren't words → 0s removed", 'fillers'],
  ['clean-up', 'cut 00:00:00–00:00:03  a greeting', 'filler talk'],
  ['clean-up', 'cut 00:00:08–00:00:11  sponsor read for a VPN', 'ads'],
  ['clean-up', 'cut 00:00:28–00:00:31  asks to like and subscribe', 'ads'],
  ['clean-up', 'cut 00:00:32–00:00:35  a greeting', 'filler talk'],
  ['clean-up', '0:40 → 0:22 (45% shorter), 9 cuts', 'plan'],
  ['render', '0:22 written in 2s; length checked'],
  ['transcripts', 'original and trimmed written'],
  ['summary', '2 chapters, 30 words'],
  ['done', 'The short video, its transcripts and its summary are ready'],
];

const logOf = (id: string, seed: SeedVideo): ReadonlyArray<Said> => {
  const created: Said = ['create', `${seed.url} at strength ${seed.strength}`];
  switch (seed.state) {
    case 'done':
      return [created, ...made(id), ...cleanedUp];
    case 'stopped':
      return [created, ...made(id), ['stop', 'stopped during clean-up']];
    case 'failed':
      return [created, made(id)[0]!, ['fail', seed.failure ?? 'It failed']];
    default:
      return [created];
  }
};

const DONE_UP_TO: Record<VideoState, number> = {
  done: STEPS.length,
  stopped: STEPS.indexOf('clean-up'),
  failed: STEPS.indexOf('download'),
  running: 0,
  queued: 0,
};

const stepsOf = (seed: SeedVideo) =>
  STEPS.map((step, at) => ({
    step,
    state:
      at < DONE_UP_TO[seed.state]
        ? ('done' as const)
        : seed.state === 'failed' && step === 'download'
          ? ('failed' as const)
          : ('pending' as const),
    progress: at < DONE_UP_TO[seed.state] ? 1 : null,
  }));

const markdown = (title: string, about: string, lines: ReadonlyArray<Line>) =>
  [
    `# ${title}`,
    '',
    about,
    '',
    ...lines.map(
      ({ start, text }) =>
        `**0:00:${String(Math.floor(start)).padStart(2, '0')}** ${text}\n`,
    ),
  ].join('\n');

const wordsOf = (lines: ReadonlyArray<Line>) =>
  lines.flatMap(({ start, end, text }) => {
    const words = text.split(' ');
    const each = (end - start) / words.length;
    return words.map((word, at) => ({
      text: word,
      start: start + at * each,
      end: start + (at + 0.8) * each,
    }));
  });

const json = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;

const filesOf = (id: string, state: VideoState) => {
  const work = `work/${id}`;
  const assets = `assets/${id}`;
  const title = titleOf(id);
  const fetched = {
    [`${assets}/thumbnail.jpg`]: new Uint8Array(20_000),
  };
  const downloaded = {
    ...fetched,
    [`${assets}/original.mp4`]: new Uint8Array(4_000_000),
  };
  if (state === 'failed') return fetched;
  if (state === 'stopped')
    return {
      ...downloaded,
      [`${work}/info.json`]: json({
        id,
        title,
        channel: 'The fake channel',
        duration: SECONDS,
        description:
          'A video made up by the fake video Plugin. Sponsored by Acme VPN: use code RIVER.',
        chapters: [
          { title: 'Rivers', start: 0, end: 20 },
          { title: 'Glaciers', start: 20, end: SECONDS },
        ],
        live: false,
        thumbnails: [`https://i.ytimg.com/vi/${id}/hqdefault.jpg`],
        height: 720,
        format: '22',
        parts: [3_000_000, 1_000_000],
      }),
      [`${work}/silences.json`]: json(
        FULL.map(({ end }) => ({
          start: end + 0.08,
          end: Math.min(SECONDS, end + 0.58),
        })),
      ),
      [`${work}/words.json`]: json(wordsOf(FULL)),
    };
  if (state !== 'done') return {};
  return {
    ...downloaded,
    [`${assets}/video.mp4`]: new Uint8Array(2_000_000),
    [`${work}/cuts.json`]: json(CUTS),
    [`${assets}/transcript.md`]: markdown(
      title,
      'The trimmed transcript, at times of the short video.',
      TRIMMED,
    ),
    [`${assets}/transcript-full.md`]: markdown(
      title,
      'The full transcript, at times of the original video.',
      FULL,
    ),
    [`${assets}/summary.md`]: `# ${title}\n\n${DETAIL.summary!.overview}\n`,
  };
};

const assetsOf = (
  id: string,
  state: VideoState,
  ref: (file: string) => string,
) => {
  const at = (file: string, from: ReadonlyArray<VideoState>) =>
    from.includes(state) ? ref(`assets/${id}/${file}`) : null;
  return {
    thumbnail: at('thumbnail.jpg', ['done', 'stopped', 'failed']),
    original: at('original.mp4', ['done', 'stopped']),
    video: at('video.mp4', ['done']),
    transcript: at('transcript.md', ['done']),
    transcriptFull: at('transcript-full.md', ['done']),
    summary: at('summary.md', ['done']),
  };
};

const latestOf = (seed: SeedVideo, said: ReadonlyArray<Said>) =>
  seed.state === 'done' ? 'Done' : said.length > 1 ? said.at(-1)![1] : null;

const seeded = (seed: SeedVideo, now: number) =>
  Effect.gen(function* () {
    const id = videoIdOf(seed.url)!;
    if ((yield* videoTable.videos.get({ id })) !== null) return;
    const disk = yield* Disk;
    const { ref } = yield* Plugin.assets;
    for (const [path, content] of Object.entries(filesOf(id, seed.state)))
      yield* disk.write(path, content);
    const said = logOf(id, seed);
    for (const [at, [step, text, label]] of said.entries())
      yield* videoTable.logs.insert({
        id: yield* nextUlid,
        video: id,
        at: now + at,
        step,
        label: label ?? null,
        text,
      });
    const begun = seed.state !== 'queued' && seed.state !== 'running';
    if (seed.state === 'done')
      yield* videoTable.details.insert({ id, ...DETAIL, updatedAt: now });
    yield* videoTable.videos.insert({
      id,
      url: seed.url,
      title: begun ? titleOf(id) : null,
      channel: begun ? 'The fake channel' : null,
      duration: begun ? SECONDS : null,
      strength: seed.strength,
      state: begun ? seed.state : 'queued',
      waiting: null,
      steps: stepsOf(seed),
      latest: latestOf(seed, said),
      error:
        seed.state === 'failed'
          ? { step: 'download', message: seed.failure ?? 'It failed' }
          : null,
      result: seed.state === 'done' ? RESULT : null,
      assets: assetsOf(id, seed.state, ref),
      bytes:
        (yield* disk.size(`work/${id}`)) + (yield* disk.size(`assets/${id}`)),
      createdAt: now,
      updatedAt: now,
    });
  });

export const seedVideos = (seeds: ReadonlyArray<SeedVideo>) =>
  Effect.gen(function* () {
    const now = yield* Clock.currentTimeMillis;
    for (const [at, seed] of seeds.entries()) yield* seeded(seed, now + at);
  }).pipe(Effect.orDie);
