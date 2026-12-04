import { Cause, Effect } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import type { Step } from '../../../../../../../../../../contract/index.ts';
import { Library } from '../../../../../../../../capabilities/library/contract/index.ts';
import { nextStep } from '../../../../../../../../logic/shared/index.ts';
import { Lanes } from '../../../../capabilities/lanes/contract/index.ts';
import type { VideoShape } from '../shared/index.ts';
import { makeStep } from './make.ts';

const messageOf = (cause: Cause.Cause<unknown>) => {
  const error = Cause.squash(cause);
  return error instanceof Error ? error.message : String(error);
};

const carryOn = (id: string, after: Step | null) =>
  Effect.gen(function* () {
    const library = yield* Library;
    const video = yield* library.video(id);
    if (video === null) return null;
    const next = nextStep(video);
    if (next === null) yield* library.finished(id);
    return next === after ? null : next;
  });

export const openingWorkers: WorkersOf<typeof VideoShape, 'Opening'> = {
  open: {
    run: (self) =>
      Effect.gen(function* () {
        const { model } = yield* self.get;
        const next = yield* carryOn(model.id, null);
        if (next !== null) yield* self.send({ _tag: 'Reached', step: next });
      }),
  },
};

export const making = (step: Step): WorkersOf<typeof VideoShape> => ({
  [step]: {
    run: (self) =>
      Effect.gen(function* () {
        const { model } = yield* self.get;
        const library = yield* Library;
        const lanes = yield* Lanes;
        const exit = yield* Effect.exit(makeStep(model.id, step, lanes.take));
        if (exit._tag === 'Failure')
          return yield* Cause.hasInterruptsOnly(exit.cause)
            ? Effect.interrupt
            : library.failed(model.id, step, messageOf(exit.cause));
        const next = yield* carryOn(model.id, step);
        if (next !== null) yield* self.send({ _tag: 'Reached', step: next });
      }),
  },
});
