import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import type { SelfOf } from '@kestack/kabuki/types';
import { changeFailed, Files, FullScreen } from '@kestack/connect-sdk/ui';
import { Positions, PositionsOn } from '../../../replica/index.ts';
import type { VideoShape } from './shape.ts';
import { readSource } from './shared/index.ts';

type Self = SelfOf<typeof VideoShape>;

const FileNamed = Schema.Struct({
  computerId: Schema.String,
  path: Schema.String,
});

const untilBack = Effect.flatMap(FullScreen, (screen) => screen.untilBack);

export const showVideo = (self: Self) =>
  Effect.andThen(untilBack, self.send({ _tag: 'BackAsked' }));

export const showPage = (self: Self) =>
  Effect.andThen(untilBack, self.send({ _tag: 'PageClosed' }));

export const showQuestion = (self: Self) =>
  Effect.andThen(untilBack, self.send({ _tag: 'QuestionClosed' }));

const rememberedTime = (computerId: string, videoId: string) =>
  Effect.map(PositionsOn.effect.snapshot({ computerId }), (read) =>
    read._tag === 'Pending'
      ? 0
      : ((read.value ?? []).find((one) => one.videoId === videoId)?.time ?? 0),
  );

export const openSource = (self: Self, key: string) =>
  Effect.scoped(
    Effect.gen(function* () {
      const { version, path } = readSource(key);
      const { props, model } = yield* self.get;
      const { computerId } = props.computer;
      const time =
        model.time ?? (yield* rememberedTime(computerId, props.video.videoId));
      const { open } = yield* Files;
      const url = yield* open({ computerId, path });
      yield* self.send({ _tag: 'SourceOpened', version, url, time });
      return yield* Effect.never;
    }),
  ).pipe(Effect.catch(() => self.send({ _tag: 'SourceLost' })));

export const tellReached = (self: Self) => self.send({ _tag: 'FileReached' });

export const rememberTime = Command.make('rememberTime', {
  args: Schema.Struct({
    computerId: Schema.String,
    videoId: Schema.String,
    time: Schema.Finite,
  }),
  run: ({ computerId, ...position }) =>
    Positions.effect
      .upsert({ computerId }, [position])
      .pipe(
        Effect.catch((error) =>
          Effect.logWarning('Where it stopped was not kept', error),
        ),
      ),
});

export const keepFile = Command.make('keepFile', {
  args: Schema.Struct({ ...FileNamed.fields, title: Schema.String }),
  run: (file) =>
    Effect.flatMap(Files, ({ keep }) => keep(file)).pipe(
      Effect.match({ onSuccess: () => undefined, onFailure: changeFailed }),
    ),
});

export const forgetFiles = Command.make('forgetFiles', {
  args: Schema.Struct({
    computerId: Schema.String,
    paths: Schema.Array(Schema.String),
  }),
  run: ({ computerId, paths }) =>
    Effect.flatMap(Files, ({ forget }) =>
      Effect.forEach(paths, (path) => forget({ computerId, path }), {
        discard: true,
      }),
    ).pipe(
      Effect.match({ onSuccess: () => undefined, onFailure: changeFailed }),
    ),
});
