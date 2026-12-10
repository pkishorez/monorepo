import { Effect, Stream } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { ShowLink } from '../../../services/show-link/contract/index.ts';
import { Sources } from '../../../services/sources/contract/index.ts';
import { Windows } from '../../../services/windows/contract/index.ts';
import type { StageShape } from './shared/index.ts';
import { placedOf } from './shared/index.ts';

export const workers: WorkersOf<typeof StageShape> = {
  link: {
    run: (self) =>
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
      }),
  },
  focus: {
    run: (self) =>
      Effect.gen(function* () {
        const sources = yield* Sources;
        yield* sources.focus.pipe(
          Stream.runForEach((focus) => self.send({ _tag: 'Focused', focus })),
        );
      }),
  },
  report: {
    each: ({ model, state }) => [
      JSON.stringify({
        slide: model.slide,
        step: model.step,
        slides: model.slides,
        showing:
          state._tag === 'Live'
            ? { _tag: 'Live', id: state.id }
            : { _tag: state._tag },
      }),
    ],
    run: (_, key) =>
      Effect.gen(function* () {
        const link = yield* ShowLink;
        const status = JSON.parse(key);
        yield* link.send({ _tag: 'Reported', ...status });
      }),
  },
  fit: {
    each: ({ model, state }) => {
      const at = state._tag === 'Live' ? placedOf(model, state.id) : null;
      if (state._tag === 'Live' && at === null) return [];
      const size = at?.stage ?? model.stageSize;
      return [`${size.width}x${size.height}`];
    },
    run: (_, key) =>
      Effect.gen(function* () {
        const [width, height] = key.split('x').map(Number);
        yield* (yield* Windows).fitStage({ width: width!, height: height! });
      }),
  },
};
