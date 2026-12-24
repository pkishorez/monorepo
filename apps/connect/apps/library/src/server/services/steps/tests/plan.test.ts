import { execFileSync, spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { levelAt } from '../real/edit/audio.ts';
import { plan } from '../real/edit/plan.ts';
import type { Amount, Plan } from '../real/edit/plan.ts';
import { sentences } from '../real/edit/words.ts';
import type { Word } from '../real/edit/words.ts';
import type { Levels } from '../services/media/contract/index.ts';
import { levelsReader } from '../services/media/real/levels.ts';
import { crossfader } from '../services/media/real/render.ts';

const RATE = 16_000;

const pcmLevels = (pcm: Int16Array): Levels => {
  const { read, levels } = levelsReader(0);
  read(Buffer.from(pcm.buffer, pcm.byteOffset, pcm.byteLength));
  return levels();
};

const LENGTH = 8.5;

const WORDS: ReadonlyArray<Word> = [
  { text: 'Hello', start: 0.5, end: 0.8 },
  { text: 'there', start: 0.9, end: 1.2 },
  { text: 'friends.', start: 1.3, end: 1.6 },
  { text: 'So', start: 4.1, end: 4.4 },
  { text: 'today', start: 4.5, end: 4.8 },
  { text: 'um', start: 6.3, end: 6.6 },
  { text: 'we', start: 7.0, end: 7.3 },
  { text: 'start.', start: 7.4, end: 7.7 },
];

const HIDDEN = { start: 5.4, end: 5.75 };

const BREATH = { start: 3.75, end: 4.0 };

const spoken = [...WORDS.map(({ start, end }) => ({ start, end })), HIDDEN];

const between = (ranges: ReadonlyArray<{ start: number; end: number }>) =>
  ranges.map(({ start, end }) => `between(t\\,${start}\\,${end})`).join('+');

const BACKGROUNDS = {
  quiet: null,
  noisy: 'anoisesrc=color=pink:amplitude=0.008:sample_rate=16000:seed=7',
  music:
    'aevalsrc=0.05*sin(2*PI*220*t)+0.04*sin(2*PI*277*t)+0.04*sin(2*PI*330*t):s=16000',
} as const;

type Ground = keyof typeof BACKGROUNDS;

const hasFfmpeg = spawnSync('ffmpeg', ['-version']).status === 0;

const synth = (ground: Ground): Int16Array => {
  const voice = `aevalsrc=(${between(spoken)})*0.3*sin(2*PI*190*t)+(${between([BREATH])})*0.012*(random(0)-0.5):s=${RATE}:d=${LENGTH}`;
  const back = BACKGROUNDS[ground];
  const graph =
    back === null
      ? `${voice}[out]`
      : `${voice}[v];${back},atrim=0:${LENGTH}[b];[v][b]amix=inputs=2:normalize=0[out]`;
  const bytes = execFileSync(
    'ffmpeg',
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-f',
      'lavfi',
      '-i',
      graph.replace('[out]', ''),
      '-t',
      String(LENGTH),
      '-ac',
      '1',
      '-ar',
      String(RATE),
      '-f',
      's16le',
      'pipe:1',
    ],
    { maxBuffer: 1 << 26 },
  );
  return new Int16Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 2);
};

const made = (ground: Ground, choice: Amount): Plan => {
  const pcm = synth(ground);
  return plan({
    words: WORDS,
    sentences: sentences(WORDS),
    cuts: [],
    levels: pcmLevels(pcm),
    choice,
    duration: LENGTH,
    fps: 30,
    origin: 0,
  });
};

const keeps = (result: Plan, time: number) =>
  result.kept.some((piece) => time >= piece.start && time < piece.end);

const keptBetween = (result: Plan, from: number, to: number) =>
  result.kept.reduce(
    (sum, piece) =>
      sum + Math.max(0, Math.min(to, piece.end) - Math.max(from, piece.start)),
    0,
  );

const onFrames = (result: Plan) =>
  result.kept.every(
    (piece) =>
      Math.abs(piece.start * 30 - Math.round(piece.start * 30)) < 1e-6 &&
      Math.abs(piece.end * 30 - Math.round(piece.end * 30)) < 1e-6,
  );

interface Join {
  readonly at: number;
  readonly gap: number;
  readonly jump: number;
}

const soundJoins = (
  made: Plan,
  levels: Levels,
  words: ReadonlyArray<Word>,
): Array<Join> => {
  const joins: Array<Join> = [];
  const { quiet } = made.background;
  let at = 0;
  const middles = words.map((word) => (word.start + word.end) / 2);
  const inKept = (time: number) =>
    made.kept.some((piece) => time >= piece.start && time < piece.end);
  const keptWords = words.filter((_, index) => inKept(middles[index]!));
  for (let i = 0; i + 1 < made.kept.length; i++) {
    const a = made.kept[i]!;
    const b = made.kept[i + 1]!;
    at += a.end - a.start;
    const before = keptWords.filter((word) => word.end <= a.end + 0.02).at(-1);
    const after = keptWords.find((word) => word.start >= b.start - 0.02);
    const gap =
      (before === undefined ? 0 : Math.max(0, a.end - before.end)) +
      (after === undefined ? 0 : Math.max(0, after.start - b.start));
    const left = levelAt(levels, a.end - levels.step);
    const right = levelAt(levels, b.start);
    joins.push({
      at,
      gap,
      jump: Math.max(left, right) > quiet ? Math.abs(left - right) : 0,
    });
  }
  return joins;
};

describe.skipIf(!hasFfmpeg)('natural cuts on audio made with ffmpeg', () => {
  it('measures each background: quiet low, noisy higher, music busy', () => {
    const quiet = made('quiet', 'Normal').background;
    const noisy = made('noisy', 'Normal').background;
    const music = made('music', 'Normal').background;
    expect(quiet.floor).toBeLessThan(-80);
    expect(noisy.floor).toBeGreaterThan(quiet.floor + 20);
    expect(noisy.quiet).toBeGreaterThan(noisy.floor);
    expect(noisy.quiet).toBeLessThan(noisy.speech - 10);
    expect(quiet.busy).toBe(false);
    expect(noisy.busy).toBe(false);
    expect(music.busy).toBe(true);
  });

  for (const ground of ['quiet', 'noisy', 'music'] as const)
    it(`shortens a long pause to a natural one on ${ground} audio, never to nothing`, () => {
      const result = made(ground, 'Normal');
      const pause = keptBetween(result, 1.6, 4.1);
      expect(pause).toBeGreaterThan(0.35);
      expect(pause).toBeLessThan(0.75);
      for (const word of WORDS.filter(({ text }) => text !== 'um'))
        expect(keeps(result, (word.start + word.end) / 2)).toBe(true);
      expect(keeps(result, 6.45)).toBe(false);
      expect(onFrames(result)).toBe(true);
      expect(result.length).toBeLessThan(LENGTH - 2);
    });

  it('keeps the breath before a word', () => {
    for (const ground of ['quiet', 'noisy'] as const) {
      const result = made(ground, 'Heavy');
      expect(keptBetween(result, 3.82, 4.0)).toBeGreaterThan(0.15);
    }
  });

  it('cuts at a quiet point, not in a sound', () => {
    for (const ground of ['quiet', 'noisy'] as const) {
      const result = made(ground, 'Normal');
      for (const gone of result.removed)
        for (const edge of [gone.start, gone.end])
          if (edge > 0 && edge < LENGTH - 0.1)
            expect(
              spoken.some(
                ({ start, end }) => edge > start + 0.01 && edge < end - 0.01,
              ),
            ).toBe(false);
    }
  });

  it('takes out a filler the transcript missed, from the sound alone', () => {
    const quiet = made('quiet', 'Fillers');
    expect(keeps(quiet, 5.57)).toBe(false);
    expect(quiet.removed.some((gone) => gone.kind === 'Filler')).toBe(true);
  });

  it('leaves music alone: no hidden fillers where the background is busy, and longer fades', () => {
    const music = made('music', 'Fillers');
    expect(keeps(music, 5.45)).toBe(true);
    expect(keeps(made('quiet', 'Fillers'), 5.45)).toBe(false);
    expect(keeps(music, 6.45)).toBe(false);
    expect(music.fade).toBeGreaterThan(made('quiet', 'Fillers').fade);
  });

  it('fillers only keeps every pause', () => {
    for (const ground of ['quiet', 'noisy', 'music'] as const) {
      const result = made(ground, 'Fillers');
      expect(keptBetween(result, 1.7, 3.7)).toBeCloseTo(2, 1);
      expect(keeps(result, 6.45)).toBe(false);
    }
  });

  it('trims more with each stronger choice', () => {
    const lengths = (['Fillers', 'Light', 'Normal', 'Heavy'] as const).map(
      (choice) => made('quiet', choice).length,
    );
    for (let i = 1; i < lengths.length; i++)
      expect(lengths[i]!).toBeLessThanOrEqual(lengths[i - 1]! + 1e-9);
    expect(lengths[0]!).toBeGreaterThan(lengths[3]!);
  });

  it('leaves no loud jump and no lost word at any join', () => {
    const pcm = synth('noisy');
    const levels = pcmLevels(pcm);
    const result = plan({
      words: WORDS,
      sentences: sentences(WORDS),
      cuts: [],
      levels,
      choice: 'Normal',
      duration: LENGTH,
      fps: 30,
      origin: 0,
    });
    const joins = soundJoins(result, levels, WORDS);
    expect(joins.length).toBeGreaterThan(0);
    for (const join of joins) expect(join.jump).toBeLessThan(6);
    for (const { text, start, end } of WORDS)
      expect(keeps(result, (start + end) / 2)).toBe(text !== 'um');
  });
});

describe('a cut Claude asks for', () => {
  const levels = {
    rate: RATE,
    step: 0.01,
    start: 0,
    db: new Float32Array(850).fill(-90),
  };
  for (const word of WORDS)
    for (let f = Math.floor(word.start * 100); f < word.end * 100; f++)
      levels.db[f] = -15;

  it('removes whole sentences and leaves a natural pause where they were', () => {
    const result = plan({
      words: WORDS,
      sentences: sentences(WORDS),
      cuts: [{ from: 1, to: 1, kind: 'Ad', reason: 'a sponsor read' }],
      levels,
      choice: 'Light',
      duration: LENGTH,
      fps: 25,
      origin: 0,
    });
    expect(keeps(result, 0.95)).toBe(false);
    expect(keeps(result, 4.25)).toBe(true);
    expect(result.removed.find((gone) => gone.kind === 'Ad')).toMatchObject({
      reason: 'a sponsor read',
      text: 'Hello there friends.',
    });
  });
});

describe('the crossfader', () => {
  const ones = (frames: number, channels: number) =>
    new Float32Array(frames * channels).fill(1);

  it('keeps the exact length, in any chunking, and joins without a dip', () => {
    const kept: Array<readonly [number, number]> = [
      [0, 1000],
      [1500, 2600],
      [2610, 4000],
    ];
    for (const chunk of [1, 97, 5000]) {
      const fader = crossfader(kept, 2, 64);
      const out: Array<number> = [];
      const source = ones(4200, 2);
      for (let at = 0; at < source.length; at += chunk * 2)
        out.push(...fader.push(source.subarray(at, at + chunk * 2)));
      out.push(...fader.end());
      expect(out.length).toBe(fader.total * 2);
      expect(fader.total).toBe(1000 + 1100 + 1390);
      const quietest = Math.min(...out);
      expect(quietest).toBeGreaterThan(0.99);
      expect(Math.max(...out)).toBeLessThan(1.42);
    }
  });

  it('plays the kept pieces in order', () => {
    const source = new Float32Array(300);
    for (let i = 0; i < 300; i++) source[i] = i;
    const fader = crossfader(
      [
        [0, 100],
        [200, 300],
      ],
      1,
      0,
    );
    const out = [...fader.push(source), ...fader.end()];
    expect(out).toEqual([
      ...Array.from({ length: 100 }, (_, i) => i),
      ...Array.from({ length: 100 }, (_, i) => 200 + i),
    ]);
  });

  it('lets a fading sound end before a pause is cut, so the join is even', () => {
    const length = 30;
    const said: ReadonlyArray<Word> = Array.from({ length: 56 }, (_, n) => {
      const start = n < 20 ? n * 0.5 : 12 + (n - 20) * 0.5;
      return { text: n === 19 ? 'reverb.' : 'word', start, end: start + 0.3 };
    });
    const tail = { start: 9.8, end: 10.6 };
    const silence = { start: tail.start, end: 12.5 };
    const pcm = new Int16Array(length * RATE);
    for (let n = 0; n < pcm.length; n++) {
      const t = n / RATE;
      const voiced = said.some((word) => t >= word.start && t < word.end);
      const fading =
        t >= tail.start && t < tail.end
          ? 0.2 * Math.exp(-6 * (t - tail.start))
          : 0;
      const bed = t >= silence.start && t < silence.end ? 0 : 0.03;
      pcm[n] = Math.round(
        32767 *
          ((voiced ? 0.3 : 0) * Math.sin(2 * Math.PI * 190 * t) +
            fading * Math.sin(2 * Math.PI * 330 * t) +
            bed * Math.sin(2 * Math.PI * 110 * t)),
      );
    }
    const levels = pcmLevels(pcm);
    const result = plan({
      words: said,
      sentences: sentences(said),
      cuts: [],
      levels,
      choice: 'Heavy',
      duration: length,
      fps: 30,
      origin: 0,
    });
    const pause = result.removed.find(
      (gone) => gone.start > tail.start && gone.end <= 12.05,
    );
    expect(pause?.kind).toBe('Pause');
    expect(levelAt(levels, pause!.start - 0.02)).toBeLessThan(
      result.background.floor - 3,
    );
    for (const join of soundJoins(result, levels, said))
      expect(join.jump).toBeLessThan(6);
  });
});
