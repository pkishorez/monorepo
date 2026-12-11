import { Cause, Effect, Exit, Option, Schema } from 'effect';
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
import { Change, VideoReplica } from './shared/index.ts';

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

const tagged = Schema.Struct({
  _tag: Schema.String,
  why: Schema.optionalKey(Schema.String),
});

const endedOf = (
  computer: string,
  change: Change,
  exit: Exit.Exit<unknown, unknown>,
) => {
  if (Exit.isSuccess(exit)) return undefined;
  const error = Option.getOrNull(
    Schema.decodeUnknownOption(tagged)(Cause.squash(exit.cause)),
  );
  if (error?._tag === 'VideoNotFound') return undefined;
  return {
    _tag: 'Failed' as const,
    computer,
    change,
    refused: error?._tag === 'NotALink',
    why: error?._tag === 'OfflineFailed' ? (error.why ?? null) : null,
  };
};

const dropAsked = Effect.flatMap(Address, (address) => address.drop);

export const save = Command.make('save', {
  args: Schema.Struct({ computer: Schema.String, change: Change.cases.Save }),
  run: ({ computer, change }) =>
    Effect.gen(function* () {
      const exit = yield* Effect.exit(
        SaveVideo({ computer, input: { url: change.url } }),
      );
      const ended = endedOf(computer, change, exit);
      if (change.asked && ended === undefined) yield* dropAsked;
      if (change.link !== null) {
        const phone = yield* Phone;
        if (ended === undefined || ended.refused)
          yield* phone.took(change.link);
        yield* phone.feel(ended === undefined ? 'success' : 'failure');
      }
      return ended;
    }),
});

export const decline = Command.make('decline', {
  args: Change.cases.Save,
  run: ({ link, asked }) =>
    Effect.gen(function* () {
      if (asked) yield* dropAsked;
      if (link !== null)
        yield* Effect.flatMap(Phone, (phone) => phone.took(link));
    }),
});

export const dismiss = Command.make('dismiss', {
  args: Schema.Struct({}),
  run: () => dropAsked,
});

export const retry = Command.make('retry', {
  args: Schema.Struct({ computer: Schema.String, change: Change.cases.Again }),
  run: ({ computer, change }) =>
    Effect.map(
      Effect.exit(RetryVideo({ computer, input: { id: change.id } })),
      (exit) => endedOf(computer, change, exit),
    ),
});

export const remove = Command.make('remove', {
  args: Schema.Struct({
    computer: Schema.String,
    change: Change.cases.Remove,
    keys: Schema.Array(Schema.String),
  }),
  run: ({ computer, change, keys }) =>
    Effect.gen(function* () {
      const exit = yield* Effect.exit(
        RemoveVideo({ computer, input: { id: change.id } }),
      );
      if (Exit.isSuccess(exit))
        yield* Effect.flatMap(Offline, (offline) =>
          Effect.forEach(keys, (key) => offline.remove({ computer, key })),
        );
      return endedOf(computer, change, exit);
    }),
});

export const trim = Command.make('trim', {
  args: Schema.Struct({ computer: Schema.String, change: Change.cases.Trim }),
  run: ({ computer, change }) =>
    Effect.gen(function* () {
      const exit = yield* Effect.exit(
        TrimVideo({
          computer,
          input: { id: change.id, choice: change.choice },
        }),
      );
      const phone = yield* Phone;
      yield* phone.feel(Exit.isSuccess(exit) ? 'tap' : 'failure');
      return endedOf(computer, change, exit);
    }),
});

export const untrim = Command.make('untrim', {
  args: Schema.Struct({ computer: Schema.String, change: Change.cases.Untrim }),
  run: ({ computer, change }) =>
    Effect.map(
      Effect.exit(CancelTrim({ computer, input: { id: change.id } })),
      (exit) => endedOf(computer, change, exit),
    ),
});

export const keep = Command.make('keep', {
  args: Schema.Struct({
    computer: Schema.String,
    change: Change.cases.Keep,
    key: Schema.String,
    title: Schema.String,
    url: Schema.String,
  }),
  run: ({ computer, change, ...copy }) =>
    Effect.gen(function* () {
      const phone = yield* Phone;
      yield* phone.feel('tap');
      const exit = yield* Effect.exit(
        Effect.flatMap(Offline, (offline) =>
          offline.keep({ computer, ...copy }),
        ),
      );
      return endedOf(computer, change, exit);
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
      }),
    ),
});

export const close = Command.make('close', {
  args: Schema.Struct({ src: Schema.String }),
  run: ({ src }) => Effect.flatMap(Offline, (offline) => offline.close(src)),
});
