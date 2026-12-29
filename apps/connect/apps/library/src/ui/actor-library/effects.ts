import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import type { SelfOf } from '@kestack/kabuki/types';
import { changeFailed, Files, Screen } from '@kestack/connect-sdk/ui';
import { AddVideo, rememberChoice, VideoNotes } from '../replica/index.ts';
import { Settings } from '../../server/rpc/library/contract/index.ts';
import type { LibraryShape } from './shape.ts';
import {
  isThingThere,
  readFileChore,
  readNotesWanted,
} from './shared/index.ts';

type Self = SelfOf<typeof LibraryShape>;

const untilBack = Effect.flatMap(Screen, ({ untilBack }) => untilBack);

export const followThing = (self: Self) =>
  Effect.gen(function* () {
    const {
      data,
      model: { opened },
    } = yield* self.get;
    const thing = data.thing.value;
    if (thing === null) return yield* self.send({ _tag: 'ThingLeft' });
    const now = yield* self.until(
      (seen) => isThingThere(seen) || seen.model.opened !== opened,
    );
    if (now.model.opened === opened)
      yield* self.send({
        _tag: 'ThingFound',
        computerId: thing.computerId,
        videoId: thing.id,
      });
  });

export const showTitleDrawer = (self: Self) =>
  Effect.andThen(untilBack, self.send({ _tag: 'TitleClosed' }));

export const showAddDialog = (self: Self) =>
  Effect.andThen(untilBack, self.send({ _tag: 'AddClosed' }));

export const showDeleteQuestion = (self: Self) =>
  Effect.andThen(untilBack, self.send({ _tag: 'DeleteClosed' }));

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
      Effect.match({
        onSuccess: () => undefined,
        onFailure: (error) =>
          ({
            _tag: 'AddFailed',
            computerId,
            link,
            settings,
            why: changeFailed(error).why,
          }) as const,
      }),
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

export const updateFile = (_: Self, key: string) =>
  Effect.gen(function* () {
    const { computerId, path, keepAs } = readFileChore(key);
    const files = yield* Files;
    yield* keepAs === null
      ? files.forget({ computerId, path })
      : files.keep({ computerId, path, title: keepAs });
  }).pipe(
    Effect.catch(({ why }) =>
      Effect.logWarning('The files on this device are not up to date', why),
    ),
  );
