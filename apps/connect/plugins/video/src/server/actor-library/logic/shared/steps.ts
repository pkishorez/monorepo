import {
  STEPS,
  type Step,
  type StepProgress,
  type StepState,
  type Strength,
  type Video,
  type VideoListing,
  type VideoState,
} from '../../../../contract/index.ts';

const ACTIVE: ReadonlyArray<VideoState> = ['queued', 'running'];

export const isActive = (video: Video) => ACTIVE.includes(video.state);

export const withStep = (
  steps: ReadonlyArray<StepProgress>,
  step: Step,
  change: Partial<StepProgress>,
) => steps.map((each) => (each.step === step ? { ...each, ...change } : each));

export const settled = (steps: ReadonlyArray<StepProgress>) =>
  steps.map((each) =>
    each.state === 'running' ||
    each.state === 'waiting' ||
    each.state === 'failed'
      ? { ...each, state: 'pending' as StepState }
      : each,
  );

export const where = (video: Video) => {
  const at = video.steps.find(
    ({ state }) => state === 'running' || state === 'waiting',
  );
  if (at === undefined) return null;
  return at.progress === null
    ? at.step
    : `${at.step} (${Math.round(at.progress * 100)}%)`;
};

export const nextStep = (video: Video): Step | null =>
  STEPS.find(
    (step) => video.steps.find((each) => each.step === step)?.state !== 'done',
  ) ?? null;

export const freshVideo = (
  id: string,
  url: string,
  strength: Strength,
  now: number,
): Video => ({
  id,
  url,
  title: null,
  channel: null,
  duration: null,
  strength,
  state: 'queued',
  waiting: null,
  steps: STEPS.map((step) => ({ step, state: 'pending', progress: null })),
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
  createdAt: now,
  updatedAt: now,
});

export const listingOf = (video: Video): VideoListing => {
  const at = video.steps.find(
    ({ state }) => state === 'running' || state === 'waiting',
  );
  return {
    id: video.id,
    url: video.url,
    title: video.title,
    state: video.state,
    step: at?.step ?? video.error?.step ?? null,
    progress: at?.progress ?? null,
    duration: video.duration,
    shortDuration: video.result?.duration ?? null,
    error: video.error?.message ?? null,
    video: video.assets.video,
  };
};
