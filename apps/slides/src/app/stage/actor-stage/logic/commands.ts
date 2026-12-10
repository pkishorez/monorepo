import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Signal } from '../../../logic/shared/index.ts';
import { ShowLink } from '../../../services/show-link/contract/index.ts';
import { Windows } from '../../../services/windows/contract/index.ts';

export const moveStage = Command.make('moveStage', {
  args: Schema.Struct({ x: Schema.Number, y: Schema.Number }),
  run: (point) =>
    Effect.gen(function* () {
      yield* (yield* Windows).moveStage(point);
    }),
});

export const tell = Command.make('tell', {
  args: Schema.Struct({ signal: Signal }),
  run: ({ signal }) =>
    Effect.gen(function* () {
      yield* (yield* ShowLink).send(signal);
    }),
});
