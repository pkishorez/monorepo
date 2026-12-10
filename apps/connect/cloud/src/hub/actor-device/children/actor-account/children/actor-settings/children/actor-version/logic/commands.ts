import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Versions } from '../../../../../../../../services/versions/contract/index.ts';

export const reload = Command.make('reload', {
  args: Schema.Struct({}),
  run: () => Effect.flatMap(Versions, (versions) => versions.reload),
});
