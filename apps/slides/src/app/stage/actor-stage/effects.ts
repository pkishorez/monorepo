import { Effect, Schema, Stream } from 'effect';
import { Command } from '@kestack/kabuki';
import type { SelfOf } from '@kestack/kabuki/types';
import { Signal } from '../../shared/index.ts';
import { ShowLink } from '../../services/show-link/contract/index.ts';
import { Sources } from '../../services/sources/contract/index.ts';
import { Windows } from '../../services/windows/contract/index.ts';
import type { StageShape } from './shape.ts';

type Self = SelfOf<typeof StageShape>;

export const listen = (self: Self) =>
  Effect.gen(function* () {
    const link = yield* ShowLink;
    yield* Effect.forkScoped(
      link.heard.pipe(
        Stream.runForEach((signal) => self.send({ _tag: 'Heard', signal })),
      ),
    );
    yield* Effect.sleep('50 millis');
    yield* link.send({ _tag: 'Hello' });
    return yield* Effect.never;
  });

export const followFocus = (self: Self) =>
  Effect.gen(function* () {
    const sources = yield* Sources;
    yield* sources.focus.pipe(
      Stream.runForEach((focus) => self.send({ _tag: 'Focused', focus })),
    );
  });

export const report = (_: Self, key: string) =>
  Effect.gen(function* () {
    const link = yield* ShowLink;
    const status = JSON.parse(key);
    yield* link.send({ _tag: 'Reported', ...status });
  });

export const fit = (_: Self, key: string) =>
  Effect.gen(function* () {
    const [width, height] = key.split('x').map(Number);
    yield* (yield* Windows).fitStage({ width: width!, height: height! });
  });

export const moveStage = Command.make('moveStage', {
  args: Schema.Struct({ x: Schema.Number, y: Schema.Number }),
  run: (point) =>
    Effect.gen(function* () {
      yield* (yield* Windows).moveStage(point);
    }),
});

export const tell = Command.make('tell', {
  args: Schema.Struct({ signal: Signal }),
  run: ({ signal }) =>
    Effect.gen(function* () {
      yield* (yield* ShowLink).send(signal);
    }),
});
