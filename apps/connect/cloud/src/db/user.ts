import { Schema } from 'effect';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

const ComputerChoice = Schema.Struct({
  computerId: Schema.String,
  enabled: Schema.Boolean,
});

const ChosenApp = Schema.Struct({
  id: Schema.String,
  version: Schema.String,
  onNewComputers: Schema.Boolean,
  computers: Schema.Array(ComputerChoice),
});

const Chosen = Schema.Struct({
  connect: Schema.String,
  apps: Schema.Array(ChosenApp),
});

export const UserRecord = EntityESchema.make('User', 'userId', {
  chosenConnect: Schema.String,
})
  .evolve(
    'v2',
    { chosenConnect: null, chosen: Chosen },
    ({ userId, chosenConnect }) => ({
      userId,
      chosen: { connect: chosenConnect, apps: [] },
    }),
  )
  .build();

export type UserRecord = typeof UserRecord.Type;
export type Chosen = typeof Chosen.Type;
