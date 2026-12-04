import { Cause, Effect, Exit, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { nextUlid } from '@kestack/std-toolkit/core';
import { Replica } from '@kestack/std-toolkit/replica';
import { Video } from '@kestack/connect-plugin-video/api';
import {
  encodeVideo,
  OneVideo,
  PrefsPatch,
  SavePrefs,
  VideoDevice,
  VideoReplica,
  videoAt,
  Watched,
  watchedId,
} from '../../../logic/shared/index.ts';
import { type Action, RememberArgs } from './shared/index.ts';

type One = typeof OneVideo.Type;

const tagOf = (error: unknown) =>
  typeof error === 'object' && error !== null && '_tag' in error
    ? String(error._tag)
    : null;

const plainly = (exit: Exit.Exit<unknown, unknown>) => {
  if (Exit.isSuccess(exit)) return null;
  return tagOf(Cause.squash(exit.cause)) === 'VideoNotFound'
    ? 'This video is gone from its Computer.'
    : 'Couldn’t reach its Computer, so nothing changed. Try again.';
};

const ended = (action: Action) => (exit: Exit.Exit<unknown, unknown>) => ({
  _tag: 'Ended' as const,
  action,
  failed: plainly(exit),
});

const Stop = Replica.mutation('StopVideo', {
  uses: [VideoReplica],
  into: ({ key }: One) => [VideoReplica.at(key)],
  run: ({ key, id }) =>
    Effect.gen(function* () {
      const video = yield* videoAt(key);
      return [yield* encodeVideo(yield* video.Stop({ id }))];
    }).pipe(Effect.scoped),
});

const Resume = Replica.mutation('ResumeVideo', {
  uses: [VideoReplica],
  into: ({ key }: One) => [VideoReplica.at(key)],
  run: ({ key, id }) =>
    Effect.gen(function* () {
      const video = yield* videoAt(key);
      return [yield* encodeVideo(yield* video.Resume({ id }))];
    }).pipe(Effect.scoped),
});

const Remove = Replica.mutation('RemoveVideo', {
  uses: [VideoReplica],
  into: ({ key }: One) => [VideoReplica.at(key)],
  run: ({ key, id }) =>
    Effect.gen(function* () {
      const row = VideoReplica.at(key).videos.get(id);
      const video = yield* videoAt(key);
      yield* video.Delete({ id }).pipe(
        Effect.catchIf(
          (error) => tagOf(error) === 'VideoNotFound',
          () => Effect.void,
        ),
      );
      if (row === undefined) return [];
      const _u = yield* nextUlid;
      return [
        yield* encodeVideo({
          value: row,
          meta: { _e: 'Video', _v: Video.latestVersion, _d: true, _u },
        }),
      ];
    }).pipe(Effect.scoped),
});

const encodeWatched = Schema.encodeEffect(Watched.entity);

const placeOf = ({ key, id, ...place }: typeof RememberArgs.Type): Watched => ({
  id: watchedId(key, id),
  time: place.time,
  tab: place.tab,
  following: place.following,
  transcriptRow: place.transcriptRow,
  cutsRow: place.cutsRow,
});

const Keep = Replica.mutation('KeepPlace', {
  uses: [VideoDevice],
  into: () => [VideoDevice.at()],
  optimistic: (args: typeof RememberArgs.Type) => {
    const watched = VideoDevice.at().watched;
    const next = placeOf(args);
    if (watched.has(next.id))
      watched.update(next.id, (draft) => {
        Object.assign(draft, next);
      });
    else watched.insert(next);
  },
  run: (args) =>
    Effect.gen(function* () {
      const _u = yield* nextUlid;
      return [
        yield* encodeWatched({
          value: placeOf(args),
          meta: { _e: 'Watched', _v: Watched.latestVersion, _d: false, _u },
        }),
      ];
    }),
});

export const stop = Command.make('stop', {
  args: OneVideo,
  run: (args) => Effect.map(Effect.exit(Stop(args)), ended('stop')),
});

export const resume = Command.make('resume', {
  args: OneVideo,
  run: (args) => Effect.map(Effect.exit(Resume(args)), ended('resume')),
});

export const remove = Command.make('remove', {
  args: OneVideo,
  run: (args) => Effect.map(Effect.exit(Remove(args)), ended('remove')),
});

export const remember = Command.make('remember', {
  args: RememberArgs,
  run: (args) =>
    Effect.as(Effect.exit(Keep(args)), { _tag: 'Remembered' as const }),
});

export const prefer = Command.make('prefer', {
  args: PrefsPatch,
  run: (patch) =>
    Effect.as(Effect.exit(SavePrefs(patch)), { _tag: 'Remembered' as const }),
});
