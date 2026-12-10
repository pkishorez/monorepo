import { Cause, Effect, Exit, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Address } from '../../services/address/contract/index.ts';
import { Offline } from '../../services/offline/contract/index.ts';
import { PICKED_KEY, videos } from './shared/index.ts';

const WHY: Readonly<Record<string, string>> = {
  NotALink:
    'That isn’t a web link. Paste a video’s address, like youtube.com/watch?v=….',
  VideoNotFound: 'That video is already gone.',
};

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
    Effect.map(Effect.exit(videos.on(place).save_video({ url })), (exit) => ({
      _tag: 'Saved' as const,
      failed: failedOf(exit),
    })),
});

export const add = Command.make('add', {
  args: Schema.Struct({ place: Schema.String, url: Schema.String }),
  run: ({ place, url }) =>
    Effect.gen(function* () {
      const exit = yield* Effect.exit(videos.on(place).save_video({ url }));
      if (Exit.isSuccess(exit)) yield* dropAsked;
      return { _tag: 'Saved' as const, failed: failedOf(exit) };
    }),
});

export const dismiss = Command.make('dismiss', {
  args: Schema.Struct({}),
  run: () => dropAsked,
});

export const retry = Command.make('retry', {
  args: Schema.Struct({ place: Schema.String, id: Schema.String }),
  run: ({ place, id }) =>
    Effect.map(Effect.exit(videos.on(place).retry_video({ id })), ended),
});

export const remove = Command.make('remove', {
  args: Schema.Struct({
    place: Schema.String,
    id: Schema.String,
    key: Schema.String,
  }),
  run: ({ place, id, key }) =>
    Effect.gen(function* () {
      const exit = yield* Effect.exit(videos.on(place).remove_video({ id }));
      if (Exit.isSuccess(exit))
        yield* Effect.flatMap(Offline, (offline) => offline.remove(key));
      return ended(exit);
    }),
});

export const keep = Command.make('keep', {
  args: Schema.Struct({
    key: Schema.String,
    title: Schema.String,
    url: Schema.String,
  }),
  run: (copy) =>
    Effect.map(
      Effect.exit(Effect.flatMap(Offline, (offline) => offline.keep(copy))),
      ended,
    ),
});

export const forget = Command.make('forget', {
  args: Schema.Struct({
    key: Schema.String,
    src: Schema.NullOr(Schema.String),
  }),
  run: ({ key, src }) =>
    Effect.flatMap(Offline, (offline) =>
      Effect.andThen(
        src === null ? Effect.void : offline.close(src),
        offline.remove(key),
      ),
    ),
});

export const open = Command.make('open', {
  args: Schema.Struct({ key: Schema.String }),
  run: ({ key }) =>
    Effect.map(
      Effect.exit(Effect.flatMap(Offline, (offline) => offline.open(key))),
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
  run: ({ place }) =>
    Effect.sync(() => {
      try {
        globalThis.localStorage?.setItem(PICKED_KEY, place);
      } catch {
        return;
      }
    }),
});
