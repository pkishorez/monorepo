import { Effect } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { videoAt } from '../../../../../logic/shared/index.ts';
import {
  clipProblemOf,
  type CutClipShape,
  type MakeArgs,
} from './shared/index.ts';

const makeClip = ({ key, id, n }: typeof MakeArgs.Type) =>
  Effect.flatMap(videoAt(key), (video) => video.MakeClip({ id, n })).pipe(
    Effect.scoped,
  );

export const workers: WorkersOf<typeof CutClipShape> = {
  make: {
    while: ({ model, props }) => model.making && props.block === null,
    run: (self) =>
      Effect.gen(function* () {
        const { model, props } = yield* self.get;
        yield* makeClip(model).pipe(
          Effect.matchEffect({
            onSuccess: (clip) => self.send({ _tag: 'ClipMade', clip }),
            onFailure: (error) =>
              self.send({
                _tag: 'ClipFailed',
                problem: clipProblemOf(error, props.computerName),
              }),
          }),
        );
      }),
  },
};
