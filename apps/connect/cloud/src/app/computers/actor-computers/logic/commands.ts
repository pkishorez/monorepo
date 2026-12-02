import { Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { retrySaved } from '../../../logic/shared/index.ts';

export const retry = Command.make('retry', {
  args: Schema.Struct({}),
  run: () => retrySaved,
});
