import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Opening } from '../../services/opening/contract/index.js';

export const reload = Command.make('reload', {
  args: Schema.Struct({}),
  run: () => Effect.flatMap(Opening, ({ reload }) => reload),
});
