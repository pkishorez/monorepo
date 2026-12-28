import { Clock, Effect } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import type { Batch, ScenariosShape } from '../shape.js';

type Self = SelfOf<typeof ScenariosShape>;

export const playChosen = (
  self: Self,
  { batches }: { readonly batches: ReadonlyArray<Batch> },
) =>
  Effect.gen(function* () {
    const { model, state } = yield* self.get;
    const taken = new Set(
      [...model.waiting, ...(state._tag === 'Idle' ? [] : [state.batch])]
        .flatMap(({ chosen }) => chosen)
        .map(({ id }) => id),
    );
    yield* self.send({
      _tag: 'Chose',
      batches: batches.flatMap((batch) => {
        const [first, ...rest] = batch.chosen.filter(
          ({ id }) => !taken.has(id),
        );
        return first === undefined
          ? []
          : [{ ...batch, chosen: [first, ...rest] as const }];
      }),
      now: yield* Clock.currentTimeMillis,
    });
  });

export const stop = (self: Self) =>
  Effect.gen(function* () {
    yield* self.send({
      _tag: 'StopAsked',
      now: yield* Clock.currentTimeMillis,
    });
  });

export const settle = (
  self: Self,
  { runs }: { readonly runs: ReadonlyArray<string> },
) =>
  Effect.asVoid(
    self.until(({ model, state }) =>
      [...model.waiting, ...(state._tag === 'Idle' ? [] : [state.batch])]
        .flatMap(({ chosen }) => chosen)
        .every(({ id }) => !runs.includes(id)),
    ),
  );
