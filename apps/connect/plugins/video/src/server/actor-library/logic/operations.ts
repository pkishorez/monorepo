import { Clock, Effect, Stream } from 'effect';
import type { InstanceOf, OperationsOf } from '@kestack/kabuki/types';
import {
  CookiesFailed,
  type Detail,
  NotReady,
  NotYouTube,
  type Strength,
  VideoExists,
  videoIdOf,
} from '../../../contract/index.ts';
import {
  freshVideo,
  isActive,
  type LibraryShape,
  listingOf,
  records,
  settled,
} from './shared/index.ts';

type Held = InstanceOf<typeof LibraryShape>;

type Asker = Parameters<
  NonNullable<OperationsOf<typeof LibraryShape>['create']>
>[0];

const isRead = (held: Held) => held.state._tag !== 'Opening';

const libraryIn = (held: Held) =>
  held.state._tag === 'Failed'
    ? Effect.die(new Error(`The videos could not be read: ${held.state.why}`))
    : Effect.succeed(held);

const opened = (self: Asker) => Effect.flatMap(self.until(isRead), libraryIn);

const once = <A, E, R>(self: Asker, effect: Effect.Effect<A, E, R>) =>
  Effect.andThen(opened(self), effect);

const following = <A, E, R>(self: Asker, stream: Stream.Stream<A, E, R>) =>
  Stream.unwrap(Effect.as(opened(self), stream));

const create = (url: string, strength: Strength) =>
  Effect.gen(function* () {
    const id = videoIdOf(url);
    if (id === null) return yield* new NotYouTube({ url });
    if ((yield* records.found(id)) !== null)
      return yield* new VideoExists({ id });
    yield* records.say(id, 'create', `${url} at strength ${strength}`);
    return yield* records.create(
      freshVideo(id, url, strength, yield* Clock.currentTimeMillis),
    );
  });

const made = <A>(id: string, what: string, read: (found: Detail) => A | null) =>
  Effect.gen(function* () {
    const video = yield* records.get(id);
    const now = yield* records.detailNow(id);
    const found = now === null ? null : read(now);
    if (found === null)
      return yield* new NotReady({
        id,
        message: `${id} has no ${what} yet: it is ${video.state}.`,
      });
    return { video, found };
  });

export const operations = {
  videos: (self, { '>': after }) => following(self, records.videos(after)),
  detail: (self, { id, '>': after }) =>
    following(self, records.detail(id, after)),
  log: (self, { id, '>': after }) => following(self, records.log(id, after)),
  create: (self, { url, strength }) => once(self, create(url, strength)),
  stop: (self, { id }) =>
    Effect.gen(function* () {
      yield* opened(self);
      const video = yield* records.get(id);
      if (isActive(video)) yield* records.stopped(id, video);
      return yield* records.entity(id);
    }),
  resume: (self, { id }) =>
    Effect.gen(function* () {
      yield* opened(self);
      const video = yield* records.get(id);
      if (isActive(video) || video.state === 'done')
        return yield* records.entity(id);
      yield* records.say(id, 'resume', 'resumed');
      yield* records.update(id, (now) => ({
        state: 'queued',
        waiting: null,
        error: null,
        steps: settled(now.steps),
        latest: 'resumed',
      }));
      return yield* records.entity(id);
    }),
  delete: (self, { id }) =>
    Effect.gen(function* () {
      yield* opened(self);
      const video = yield* records.get(id);
      if (isActive(video))
        yield* records.update(id, () => ({ state: 'stopped', waiting: null }));
      yield* records.remove(id);
      yield* self.send({ _tag: 'Deleted', id });
      yield* self.until(({ model }) => !model.removing.includes(id));
    }),
  makeClip: (self, { id, n }) =>
    Effect.gen(function* () {
      yield* opened(self);
      yield* records.get(id);
      const key = `${id}/${n}`;
      yield* self.send({ _tag: 'ClipAsked', key });
      const outcome = yield* self
        .until(({ model }) =>
          model.clips.some((clip) => clip.key === key && clip.outcome !== null),
        )
        .pipe(
          Effect.map(
            ({ model }) =>
              model.clips.find((clip) => clip.key === key)!.outcome!,
          ),
          Effect.ensuring(self.send({ _tag: 'ClipTaken', key })),
        );
      if (outcome._tag === 'Refused') return yield* Effect.fail(outcome.error);
      yield* records
        .update(id, () => ({ bytes: outcome.bytes }))
        .pipe(Effect.catchTag('VideoNotFound', () => Effect.void));
      return outcome.clip;
    }),
  setup: (self) =>
    self.changes.pipe(
      Stream.filter(isRead),
      Stream.mapEffect(libraryIn),
      Stream.map(({ model }) => model.setup),
      Stream.changes,
    ),
  retrySetup: (self) =>
    once(self, Effect.asVoid(self.send({ _tag: 'RetryAsked' }))),
  setCookies: (self, { browser }) =>
    Effect.gen(function* () {
      yield* opened(self);
      yield* self.send({ _tag: 'CookiesAsked', browser });
      const { model } = yield* self.get;
      const { cookies } = (yield* self.until(
        (now) => now.model.cookies.n >= model.asked.cookies,
      )).model;
      if (cookies.refused !== null)
        return yield* new CookiesFailed({ message: cookies.refused });
    }),
  listVideos: (self) =>
    once(
      self,
      Effect.map(records.all, (all) => ({ videos: all.map(listingOf) })),
    ),
  createVideo: (self, { url, strength }) =>
    once(
      self,
      Effect.map(create(url, strength), ({ value }) => listingOf(value)),
    ),
  summary: (self, { id }) =>
    once(
      self,
      Effect.map(
        made(id, 'summary', ({ summary }) => summary),
        ({ video, found }) => ({ id, title: video.title, summary: found }),
      ),
    ),
  transcript: (self, { id, which }) =>
    once(
      self,
      Effect.map(
        made(id, 'transcript', ({ transcript }) =>
          transcript === null ? null : transcript[which],
        ),
        ({ video, found }) => ({ id, title: video.title, lines: found }),
      ),
    ),
} satisfies OperationsOf<typeof LibraryShape>;
