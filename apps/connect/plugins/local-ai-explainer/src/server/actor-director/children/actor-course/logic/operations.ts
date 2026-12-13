import { Effect } from 'effect';
import type { OperationsOf } from '@kestack/kabuki/types';
import type { CourseShape } from './shared/index.ts';

export const operations = {
  retry: (self) =>
    Effect.gen(function* () {
      const { model, state } = yield* self.get;
      if (state._tag !== 'Failed') return model.row;
      yield* self.send({ _tag: 'Retried' });
      return (yield* self.until((held) => held.state._tag !== 'Failed')).model
        .row;
    }),
  mark: (self, { lesson, done }) =>
    Effect.gen(function* () {
      const { model } = yield* self.get;
      if (!model.row.lessons[lesson]?.url) return null;
      yield* self.send({ _tag: 'Marked', lesson, done });
      return (yield* self.until(
        (held) => held.model.row.watched.includes(lesson) === done,
      )).model.row;
    }),
} satisfies OperationsOf<typeof CourseShape>;
