import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import type { SelfOf } from '@kestack/kabuki/types';
import { Files } from '@kestack/connect-sdk/ui';
import {
  AddVideo,
  libraryServer,
  rememberChoice,
  VideoNotes,
} from '../replica/index.ts';
import { Settings } from '../../server/rpc/library/contract/index.ts';
import type { LibraryShape } from './shape.ts';
import {
  changeFailed,
  readFileOutdated,
  readNotesWanted,
} from './shared/index.ts';

type Self = SelfOf<typeof LibraryShape>;

export const add = Command.make('add', {
  args: Schema.Struct({
    computerId: Schema.String,
    link: Schema.String,
    settings: Settings,
  }),
  run: ({ computerId, link, settings }) =>
    Effect.andThen(
      rememberChoice({ computerId, settings }).pipe(
        Effect.catch((error) =>
          Effect.logWarning('The last choice was not kept', error),
        ),
      ),
      AddVideo.effect.run({
        computerId,
        videoId: crypto.randomUUID(),
        link: link.trim(),
        addedAt: new Date().toISOString(),
        settings,
      }),
    ).pipe(
      Effect.match({ onSuccess: () => undefined, onFailure: changeFailed }),
    ),
});

export const checkTools = Command.make('checkTools', {
  args: Schema.Struct({ computerId: Schema.String }),
  run: ({ computerId }) =>
    libraryServer
      .ask(computerId, (server) => server.CheckTools())
      .pipe(
        Effect.match({ onSuccess: () => undefined, onFailure: changeFailed }),
      ),
});

export const refreshNotes = (_: Self, key: string) =>
  Effect.gen(function* () {
    const { computerId, videoId, version } = readNotesWanted(key);
    const one = { computerId, videoId };
    yield* VideoNotes.effect.prefetch(one);
    const read = yield* VideoNotes.effect.snapshot(one);
    const held = read._tag === 'Pending' ? null : read.value;
    if (held?.version !== version) yield* VideoNotes.effect.refresh(one);
  }).pipe(
    Effect.catch((error) =>
      Effect.logWarning('The notes could not be refreshed', error),
    ),
  );

export const replaceFile = (_: Self, key: string) =>
  Effect.gen(function* () {
    const { computerId, path, now } = readFileOutdated(key);
    const files = yield* Files;
    if (now !== null) yield* files.keep({ computerId, ...now });
    yield* files.forget({ computerId, path });
  }).pipe(
    Effect.catch(({ why }) =>
      Effect.logWarning('An old file is still on this device', why),
    ),
  );
