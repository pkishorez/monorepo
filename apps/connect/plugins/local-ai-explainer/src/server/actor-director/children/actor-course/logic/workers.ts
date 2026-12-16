import { Cause, Effect, Schedule, Stream } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { Log } from '../../../capabilities/log/contract/index.ts';
import { Studio } from '../../../../services/studio/contract/index.ts';
import type { CourseShape } from './shared/index.ts';

const WHY_MAX = 400;

const AGAIN = Schedule.min([
  Schedule.exponential('200 millis'),
  Schedule.spaced('10 seconds'),
]);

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
                yield* Effect.suspend(() => studio.save(now.row, write)).pipe(
                  Effect.catchCause((cause) =>
                    Cause.hasInterruptsOnly(cause)
                      ? Effect.interrupt
                      : Effect.andThen(
                          Effect.logWarning(
                            'A series could not be kept; trying again',
                            cause,
                          ),
                          Effect.fail(cause),
                        ),
                  ),
                  Effect.retry(AGAIN),
                  Effect.orDie,
                );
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
        const log = yield* Log;
        const { model, state } = yield* self.get;
        if (state._tag === 'Queued') yield* self.send({ _tag: 'Started' });
        yield* studio.produce(model.row, {
          planned: (sources, lessons) =>
            Effect.asVoid(self.send({ _tag: 'Planned', sources, lessons })),
          progress: (line) =>
            Effect.asVoid(self.send({ _tag: 'Progressed', line })),
          lesson: (lesson, of) =>
            Effect.asVoid(self.send({ _tag: 'LessonStarted', lesson, of })),
          rendered: (lesson, url) =>
            Effect.asVoid(self.send({ _tag: 'LessonRendered', lesson, url })),
          logged: log.record,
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
