import { Effect, Schedule } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { clientOf } from '@kestack/connect/plugin';
import { TodosPlugin } from '@kestack/connect-plugin-todos/api';
import { instanceAt } from '../../../../../logic/shared/index.ts';
import type { TodoListShape } from './shared/index.ts';

const AGAIN_AFTER = '5 seconds';

export const workers: WorkersOf<typeof TodoListShape> = {
  assets: {
    run: (self) =>
      Effect.gen(function* () {
        const { model } = yield* self.get;
        const todos = yield* clientOf(TodosPlugin, instanceAt(model.key));
        const refs = yield* todos.Assets();
        yield* self.send({ _tag: 'AssetsHeard', refs });
      }).pipe(
        Effect.scoped,
        Effect.retry(Schedule.spaced(AGAIN_AFTER)),
        Effect.ignore,
      ),
  },
};
