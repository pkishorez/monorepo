import { Cause, Effect, Exit, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Replica } from '@kestack/std-toolkit/replica';
import { videoIdOf } from '@kestack/connect-plugin-video/api';
import {
  encodeVideo,
  PrefsPatch,
  SavePrefs,
  videoAt,
  VideoReplica,
} from '../../../../../logic/shared/index.ts';
import { CreateArgs, NOT_YOUTUBE, type Outcome } from './shared/index.ts';

const Create = Replica.mutation('CreateVideo', {
  uses: [VideoReplica],
  into: ({ key }: typeof CreateArgs.Type) => [VideoReplica.at(key)],
  run: ({ key, url, strength }) =>
    Effect.gen(function* () {
      const video = yield* videoAt(key);
      const made = yield* video.Create({ url, strength });
      return [yield* encodeVideo(made)];
    }).pipe(Effect.scoped),
});

const tagOf = (error: unknown) =>
  typeof error === 'object' && error !== null && '_tag' in error
    ? String(error._tag)
    : null;

export const outcomeOf = (
  args: typeof CreateArgs.Type,
  exit: Exit.Exit<unknown, unknown>,
): Outcome => {
  const id = videoIdOf(args.url) ?? args.url;
  if (Exit.isSuccess(exit)) return { _tag: 'Made', id };
  const error = Cause.squash(exit.cause);
  const cause =
    typeof error === 'object' && error !== null && 'cause' in error
      ? error.cause
      : null;
  const tag = tagOf(error) ?? tagOf(cause);
  if (tag === 'VideoExists') return { _tag: 'Exists', id };
  if (tag === 'NotYouTube') return { _tag: 'Refused', message: NOT_YOUTUBE };
  return {
    _tag: 'Refused',
    message:
      'Couldn’t add the video. Check that its Computer is online, then try again.',
  };
};

export const create = Command.make('create', {
  args: CreateArgs,
  run: (args) =>
    Effect.map(Effect.exit(Create(args)), (exit) => ({
      _tag: 'CreateEnded' as const,
      args,
      outcome: outcomeOf(args, exit),
    })),
});

export const remember = Command.make('remember', {
  args: Schema.Struct({ patch: PrefsPatch }),
  run: ({ patch }) =>
    Effect.as(Effect.ignore(SavePrefs(patch)), {
      _tag: 'Remembered' as const,
    }),
});
