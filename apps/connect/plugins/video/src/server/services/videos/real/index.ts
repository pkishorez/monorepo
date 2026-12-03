import { Clock, Effect, Layer } from 'effect';
import {
  type Detail,
  NotReady,
  NotYouTube,
  STEPS,
  type Strength,
  type Video,
  VideoExists,
  videoIdOf,
  type VideoListing,
} from '../../../../plugin.ts';
import { Jobs } from '../../jobs/contract/index.ts';
import { Library } from '../../library/contract/index.ts';
import { type SeedVideo, Videos } from '../contract/index.ts';

const listingOf = (video: Video): VideoListing => {
  const at = video.steps.find(
    ({ state }) => state === 'running' || state === 'waiting',
  );
  const failedAt = video.error?.step ?? null;
  return {
    id: video.id,
    url: video.url,
    title: video.title,
    state: video.state,
    step: at?.step ?? failedAt,
    progress: at?.progress ?? null,
    duration: video.duration,
    shortDuration: video.result?.duration ?? null,
    error: video.error?.message ?? null,
    video: video.assets.video,
  };
};

const freshVideo = (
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

const open = Effect.gen(function* () {
  const library = yield* Library;
  const jobs = yield* Jobs;

  const create = (url: string, strength: Strength) =>
    Effect.gen(function* () {
      const id = videoIdOf(url);
      if (id === null) return yield* new NotYouTube({ url });
      if ((yield* library.found(id)) !== null)
        return yield* new VideoExists({ id });
      const now = yield* Clock.currentTimeMillis;
      const made = yield* library.create(freshVideo(id, url, strength, now));
      yield* library.say(id, 'create', `${url} at strength ${strength}`);
      return { id, made };
    });

  const start = (url: string, strength: Strength) =>
    Effect.gen(function* () {
      const { id, made } = yield* create(url, strength);
      yield* jobs.start(id);
      return made;
    });

  const ready = <A>(
    id: string,
    what: string,
    read: (found: Detail) => A | null,
  ) =>
    Effect.gen(function* () {
      const video = yield* library.get(id);
      const now = yield* library.detailNow(id);
      const found = now === null ? null : read(now);
      if (found === null)
        return yield* new NotReady({
          id,
          message: `${id} has no ${what} yet: it is ${video.state}.`,
        });
      return { video, found };
    });

  return Videos.of({
    create: start,
    createListed: (url, strength) =>
      Effect.map(start(url, strength), ({ value }) => listingOf(value)),
    list: Effect.map(library.all, (all) => all.map(listingOf)),
    summary: (id) =>
      Effect.map(
        ready(id, 'summary', ({ summary }) => summary),
        ({ video, found }) => ({ id, title: video.title, summary: found }),
      ),
    transcript: (id, which) =>
      Effect.map(
        ready(id, 'transcript', ({ transcript }) =>
          transcript === null ? null : transcript[which],
        ),
        ({ video, found }) => ({ id, title: video.title, lines: found }),
      ),
    seed: (seeds: ReadonlyArray<SeedVideo>) =>
      Effect.gen(function* () {
        if ((yield* library.all).length > 0) return;
        for (const seed of seeds) {
          const { id } = yield* create(seed.url, seed.strength);
          yield* jobs.seed({
            id,
            state: seed.state,
            ...(seed.failure === undefined ? {} : { failure: seed.failure }),
          });
        }
      }),
  });
});

export const VideosReal = Layer.effect(Videos, open);
