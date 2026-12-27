import { Clock, Effect } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import type { Chosen, ScenariosShape } from '../shape.js';

type Self = SelfOf<typeof ScenariosShape>;

export const playChosen = (
  self: Self,
  { chosen }: { readonly chosen: ReadonlyArray<Chosen> },
) =>
  Effect.gen(function* () {
    const { model, state } = yield* self.get;
    const taken = new Set(
      [...model.waiting, ...(state._tag === 'Idle' ? [] : [state.chosen])].map(
        ({ id }) => id,
      ),
    );
    yield* self.send({
      _tag: 'Chose',
      chosen: chosen.filter(({ id }) => !taken.has(id)),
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
    self.until(
      ({ model, state }) =>
        !model.waiting.some(({ id }) => runs.includes(id)) &&
        (state._tag === 'Idle' || !runs.includes(state.chosen.id)),
    ),
  );
