import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Doors } from '../../../../../../services/doors/contract/index.ts';

export const rememberDoor = Command.make('rememberDoor', {
  args: Schema.Struct({ plugin: Schema.String, account: Schema.String }),
  run: ({ plugin, account }) =>
    Effect.flatMap(Doors, (doors) => doors.opened(plugin, account)),
});
