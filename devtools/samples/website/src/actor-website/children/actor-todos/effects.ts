import { Effect } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import { TodosClient, whyRefused } from '../../../../../todos/client/index.ts';
import type { TodosShape } from './shape.ts';

export const add = (self: SelfOf<typeof TodosShape, 'Saving'>) =>
  Effect.gen(function* () {
    const { title } = (yield* self.get).state;
    yield* (yield* TodosClient).add(title);
    yield* self.send({ _tag: 'Changed' });
  }).pipe(
    Effect.catch((error) =>
      self.send({ _tag: 'ChangeFailed', why: whyRefused(error) }),
    ),
    Effect.catchDefect((defect) =>
      self.send({ _tag: 'ChangeFailed', why: String(defect) }),
    ),
  );

export const removeAll = (self: SelfOf<typeof TodosShape, 'Removing'>) =>
  Effect.flatMap(TodosClient, ({ removeAll }) => removeAll).pipe(
    Effect.andThen(self.send({ _tag: 'Changed' })),
    Effect.catch((error) =>
      self.send({ _tag: 'ChangeFailed', why: whyRefused(error) }),
    ),
    Effect.catchDefect((defect) =>
      self.send({ _tag: 'ChangeFailed', why: String(defect) }),
    ),
  );
