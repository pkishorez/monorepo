import { Cause, Effect, Stream } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { Studio } from '../../../../services/studio/contract/index.ts';
import type { CourseShape } from './shared/index.ts';

const WHY_MAX = 400;

const whyOf = (cause: Cause.Cause<unknown>) => {
  const error = Cause.squash(cause);
  const why =
    typeof error === 'object' && error !== null && 'why' in error
      ? String(error.why)
      : error instanceof Error
        ? error.message
        : String(error);
  return why.slice(0, WHY_MAX);
};

export const workers: WorkersOf<typeof CourseShape> = {
  keep: {
    run: (self) =>
      Effect.gen(function* () {
        const studio = yield* Studio;
        const { model } = yield* self.get;
        let kept = model.write === 'none' ? model.row : null;
        let write: 'insert' | 'update' =
          model.write === 'insert' ? 'insert' : 'update';
        yield* Stream.runForEach(self.changes, ({ model: now }) =>
          now.row === kept
            ? Effect.void
            : Effect.gen(function* () {
                yield* studio.save(now.row, write);
                kept = now.row;
                write = 'update';
              }),
        );
      }),
  },
  produce: {
    while: ({ state, props }) =>
      props.turn &&
      (state._tag === 'Queued' ||
        state._tag === 'Planning' ||
        state._tag === 'Rendering'),
    run: (self) =>
      Effect.gen(function* () {
        const studio = yield* Studio;
        const { model, state } = yield* self.get;
        if (state._tag === 'Queued') yield* self.send({ _tag: 'Started' });
        yield* studio.produce(model.row, {
          planned: (sources, lessons) =>
            Effect.asVoid(self.send({ _tag: 'Planned', sources, lessons })),
          lesson: (lesson, of) =>
            Effect.asVoid(self.send({ _tag: 'LessonStarted', lesson, of })),
          rendered: (lesson, url) =>
            Effect.asVoid(self.send({ _tag: 'LessonRendered', lesson, url })),
        });
        yield* self.send({ _tag: 'Finished' });
      }).pipe(
        Effect.catchCause((cause) =>
          Cause.hasInterruptsOnly(cause)
            ? Effect.interrupt
            : Effect.asVoid(self.send({ _tag: 'Stopped', why: whyOf(cause) })),
        ),
      ),
  },
};
