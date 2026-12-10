import { Cause, Effect, Exit, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Phone, Plugin } from '@kestack/connect-plugin/ui';
import {
  cancelTrim,
  removeVideo,
  retryVideo,
  saveVideo,
  trimVideo,
} from '../../../actions.ts';
import { Address } from '../../services/address/contract/index.ts';
import { Offline } from '../../services/offline/contract/index.ts';
import { VideoReplica } from './shared/index.ts';

const SaveVideo = Plugin.mutation(VideoReplica, saveVideo, {
  into: 'videos',
  optimistic: ({ computer, input, pending }) =>
    VideoReplica.at(computer).videos.insert({
      id: pending,
      url: input.url,
      title: null,
      channel: null,
      duration: null,
      thumbnail: null,
      state: 'queued',
      progress: 0,
      error: null,
      file: null,
      fileUrl: null,
      size: null,
      savedAt: Date.now(),
      readyAt: null,
    }),
});

const RetryVideo = Plugin.mutation(VideoReplica, retryVideo, {
  into: 'videos',
  optimistic: ({ computer, input }) => {
    const videos = VideoReplica.at(computer).videos;
    if (videos.get(input.id)?.state === 'failed')
      videos.update(input.id, (video) => {
        video.state = 'queued';
        video.progress = 0;
        video.error = null;
      });
  },
});

const RemoveVideo = Plugin.mutation(VideoReplica, removeVideo, {
  into: 'videos',
  optimistic: ({ computer, input }) => {
    const videos = VideoReplica.at(computer).videos;
    if (videos.has(input.id)) videos.delete(input.id);
  },
  answer: ({ input }) => ({ removed: [input.id] }),
});

const TrimVideo = Plugin.mutation(VideoReplica, trimVideo, {
  into: 'videos',
  optimistic: ({ computer, input }) => {
    const videos = VideoReplica.at(computer).videos;
    if (videos.has(input.id))
      videos.update(input.id, (video) => {
        video.edit = {
          choice: input.choice,
          state: 'queued',
          step: video.state === 'ready' ? 'listening' : 'waiting',
          progress: 0,
          error: null,
          missing: null,
          file: null,
          size: null,
          length: null,
          cuts: null,
          askedAt: Date.now(),
        };
      });
  },
});

const CancelTrim = Plugin.mutation(VideoReplica, cancelTrim, {
  into: 'videos',
});

const WHY: Readonly<Record<string, string>> = {
  NotALink:
    'That isn’t a web link. Paste a video’s address, like youtube.com/watch?v=….',
  VideoNotFound: 'That video is already gone.',
};

const LATER =
  'Couldn’t save the link you shared. Connect keeps it and asks again next time it opens.';

const failedOf = (exit: Exit.Exit<unknown, unknown>) => {
  if (Exit.isSuccess(exit)) return null;
  const error = Cause.squash(exit.cause);
  const tagged =
    typeof error === 'object' && error !== null && '_tag' in error
      ? (error as { readonly _tag: unknown; readonly why?: unknown })
      : null;
  if (tagged?._tag === 'OfflineFailed' && typeof tagged.why === 'string')
    return `Couldn’t keep it on this device: ${tagged.why}`;
  return (
    WHY[typeof tagged?._tag === 'string' ? tagged._tag : ''] ??
    'Couldn’t reach that Computer, so nothing changed. Try again.'
  );
};

const ended = (exit: Exit.Exit<unknown, unknown>) => ({
  _tag: 'Ended' as const,
  failed: failedOf(exit),
});

const dropAsked = Effect.flatMap(Address, (address) => address.drop);

export const save = Command.make('save', {
  args: Schema.Struct({ place: Schema.String, url: Schema.String }),
  run: ({ place, url }) =>
    Effect.map(
      Effect.exit(SaveVideo({ computer: place, input: { url } })),
      ended,
    ),
});

export const add = Command.make('add', {
  args: Schema.Struct({ place: Schema.String, url: Schema.String }),
  run: ({ place, url }) =>
    Effect.gen(function* () {
      const exit = yield* Effect.exit(
        SaveVideo({ computer: place, input: { url } }),
      );
      if (Exit.isSuccess(exit)) yield* dropAsked;
      return ended(exit);
    }),
});

export const saveShared = Command.make('saveShared', {
  args: Schema.Struct({
    place: Schema.String,
    url: Schema.String,
    link: Schema.String,
  }),
  run: ({ place, url, link }) =>
    Effect.gen(function* () {
      const phone = yield* Phone;
      const failed = failedOf(
        yield* Effect.exit(SaveVideo({ computer: place, input: { url } })),
      );
      const settled = failed === null || failed === WHY['NotALink'];
      if (settled) yield* phone.took(link);
      yield* phone.feel(failed === null ? 'success' : 'failure');
      return { _tag: 'Ended' as const, failed: settled ? failed : LATER };
    }),
});

export const dismiss = Command.make('dismiss', {
  args: Schema.Struct({}),
  run: () => dropAsked,
});

export const retry = Command.make('retry', {
  args: Schema.Struct({ place: Schema.String, id: Schema.String }),
  run: ({ place, id }) =>
    Effect.map(
      Effect.exit(RetryVideo({ computer: place, input: { id } })),
      ended,
    ),
});

export const remove = Command.make('remove', {
  args: Schema.Struct({
    place: Schema.String,
    id: Schema.String,
    keys: Schema.Array(Schema.String),
  }),
  run: ({ place, id, keys }) =>
    Effect.gen(function* () {
      const exit = yield* Effect.exit(
        RemoveVideo({ computer: place, input: { id } }),
      );
      if (Exit.isSuccess(exit))
        yield* Effect.flatMap(Offline, (offline) =>
          Effect.forEach(keys, (key) =>
            offline.remove({ computer: place, key }),
          ),
        );
      return ended(exit);
    }),
});

export const trim = Command.make('trim', {
  args: Schema.Struct({
    place: Schema.String,
    id: Schema.String,
    choice: Schema.Literals(['fillers', 'light', 'normal', 'heavy']),
  }),
  run: ({ place, id, choice }) =>
    Effect.gen(function* () {
      const exit = yield* Effect.exit(
        TrimVideo({ computer: place, input: { id, choice } }),
      );
      const phone = yield* Phone;
      yield* phone.feel(Exit.isSuccess(exit) ? 'tap' : 'failure');
      return ended(exit);
    }),
});

export const untrim = Command.make('untrim', {
  args: Schema.Struct({ place: Schema.String, id: Schema.String }),
  run: ({ place, id }) =>
    Effect.map(
      Effect.exit(CancelTrim({ computer: place, input: { id } })),
      ended,
    ),
});

export const keep = Command.make('keep', {
  args: Schema.Struct({
    computer: Schema.String,
    key: Schema.String,
    title: Schema.String,
    url: Schema.String,
  }),
  run: (copy) =>
    Effect.gen(function* () {
      const phone = yield* Phone;
      yield* phone.feel('tap');
      return ended(
        yield* Effect.exit(
          Effect.flatMap(Offline, (offline) => offline.keep(copy)),
        ),
      );
    }),
});

export const forget = Command.make('forget', {
  args: Schema.Struct({
    computer: Schema.String,
    key: Schema.String,
    src: Schema.NullOr(Schema.String),
  }),
  run: ({ computer, key, src }) =>
    Effect.flatMap(Offline, (offline) =>
      Effect.andThen(
        src === null ? Effect.void : offline.close(src),
        offline.remove({ computer, key }),
      ),
    ),
});

export const open = Command.make('open', {
  args: Schema.Struct({ computer: Schema.String, key: Schema.String }),
  run: (at) =>
    Effect.map(
      Effect.exit(Effect.flatMap(Offline, (offline) => offline.open(at))),
      (exit) => ({
        _tag: 'Opened' as const,
        src: Exit.isSuccess(exit) ? exit.value : null,
        failed: failedOf(exit),
      }),
    ),
});

export const close = Command.make('close', {
  args: Schema.Struct({ src: Schema.String }),
  run: ({ src }) => Effect.flatMap(Offline, (offline) => offline.close(src)),
});

export const remember = Command.make('remember', {
  args: Schema.Struct({ place: Schema.String }),
  run: ({ place }) => Effect.ignore(Plugin.pick(place)),
});
