import { describe, expect, it } from 'vitest';
import type { SetupStep, Video } from '@kestack/connect-plugin-video/api';
import {
  blockOf,
  currentStepOf,
  droppedKeys,
  overallOf,
  setupChangesOf,
  shorterOf,
} from '../logic/shared/index.ts';

const ada = {
  computer: 'ada',
  computerName: 'Ada-MacBook',
  name: 'default',
  status: { _tag: 'Ready' as const },
  reachable: true,
};

const video = (overrides: Partial<Video>): Video => ({
  id: 'riverValley',
  url: 'https://www.youtube.com/watch?v=riverValley',
  title: 'Rivers',
  channel: null,
  duration: 2530,
  strength: 'normal',
  state: 'running',
  waiting: null,
  steps: [
    { step: 'info', state: 'done', progress: null },
    { step: 'download', state: 'done', progress: null },
    { step: 'audio', state: 'done', progress: null },
    { step: 'transcribe', state: 'running', progress: 0.42 },
    { step: 'clean-up', state: 'pending', progress: null },
    { step: 'render', state: 'pending', progress: null },
    { step: 'transcripts', state: 'pending', progress: null },
    { step: 'summary', state: 'pending', progress: null },
  ],
  latest: null,
  error: null,
  result: null,
  assets: {
    thumbnail: null,
    video: null,
    original: null,
    transcript: null,
    transcriptFull: null,
    summary: null,
  },
  bytes: 0,
  createdAt: 0,
  updatedAt: 0,
  ...overrides,
});

describe('which saved data goes', () => {
  it('drops only the Instances a live list no longer has', () => {
    expect(
      droppedKeys(['ada/default', 'mini/default'], ['ada/default']),
    ).toEqual(['mini/default']);
  });
});

describe('what a write is refused for', () => {
  it('refuses everything while this device is offline', () => {
    expect(blockOf(false, ada)).toBe('Offline');
  });

  it('refuses while the Computer is away, or the Instance is not Ready', () => {
    expect(blockOf(true, { ...ada, reachable: false })).toBe('Away');
    expect(blockOf(true, { ...ada, status: { _tag: 'Stopped' } })).toBe(
      'NotRunning',
    );
    expect(blockOf(true, null)).toBe('NotRunning');
  });

  it('allows writes to a reachable, Ready Instance while online', () => {
    expect(blockOf(true, ada)).toBeNull();
  });
});

describe('where a video is', () => {
  it('names the step that runs, and its place among the eight', () => {
    expect(currentStepOf(video({}))).toEqual({
      step: 'transcribe',
      state: 'running',
      progress: 0.42,
      place: 4,
      of: 8,
    });
  });

  it('names the step that failed', () => {
    const failed = video({
      state: 'failed',
      steps: video({}).steps.map((each) =>
        each.step === 'transcribe' ? { ...each, state: 'failed' } : each,
      ),
      error: { step: 'transcribe', message: 'no speech' },
    });
    expect(currentStepOf(failed)).toMatchObject({
      step: 'transcribe',
      place: 4,
    });
  });

  it('says how much shorter a done video is', () => {
    const done = video({
      state: 'done',
      result: {
        duration: 1675,
        removed: { silence: 0, fillers: 0, ads: 0, fillerTalk: 0 },
        cuts: 86,
      },
    });
    expect(shorterOf(done)).toBe('34% shorter');
  });
});

describe('how far a video is overall', () => {
  it('weighs each step by how long it takes, the running one by its progress', () => {
    expect(overallOf(video({}))).toBeCloseTo(0.417);
  });

  it('counts a running step with no progress as not started', () => {
    const steps = video({}).steps.map((each) =>
      each.step === 'transcribe' ? { ...each, progress: null } : each,
    );
    expect(overallOf(video({ steps }))).toBeCloseTo(0.27);
  });

  it('is nothing before the first step and all once every step is done', () => {
    const pending = video({}).steps.map((each) => ({
      ...each,
      state: 'pending' as const,
      progress: null,
    }));
    const done = pending.map((each) => ({ ...each, state: 'done' as const }));
    expect(overallOf(video({ steps: pending }))).toBe(0);
    expect(overallOf(video({ steps: done }))).toBe(1);
  });
});

describe('what Setup saves', () => {
  const steps: ReadonlyArray<SetupStep> = [
    { name: 'ffmpeg', title: 'ffmpeg', status: { _tag: 'Done', detail: null } },
    {
      name: 'speech-model',
      title: 'Speech model',
      status: { _tag: 'Running', percent: 30, detail: '312 of 640 MB' },
    },
  ];

  it('keeps one row per step, in order, the first time', () => {
    const first = setupChangesOf({}, steps);
    expect(first.changed.map(({ id, at }) => [id, at])).toEqual([
      ['ffmpeg', 0],
      ['speech-model', 1],
    ]);
    expect(first.gone).toEqual([]);
  });

  it('keeps only the steps that changed, and drops the ones gone', () => {
    const { seen } = setupChangesOf({ old: 'x' }, steps);
    const next = setupChangesOf(seen, [
      steps[0]!,
      {
        ...steps[1]!,
        status: { _tag: 'Done', detail: 'Parakeet' },
      },
    ]);
    expect(next.changed.map(({ id }) => id)).toEqual(['speech-model']);
    expect(setupChangesOf({ old: 'x' }, steps).gone).toEqual(['old']);
  });
});
