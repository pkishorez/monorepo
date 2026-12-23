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

const ChosenV2 = Schema.Struct({
  connect: Schema.String,
  apps: Schema.Array(ChosenApp),
});

const Chosen = Schema.Struct({
  revision: Schema.Int,
  connect: Schema.String,
  apps: Schema.Array(ChosenApp),
});

export const UserRecord = EntityESchema.make('User', 'userId', {
  chosenConnect: Schema.String,
})
  .evolve(
    'v2',
    { chosenConnect: null, chosen: ChosenV2 },
    ({ userId, chosenConnect }) => ({
      userId,
      chosen: { connect: chosenConnect, apps: [] },
    }),
  )
  .evolve('v3', { chosen: Chosen }, ({ userId, chosen }) => ({
    userId,
    chosen: { revision: 0, ...chosen },
  }))
  .build();

export type UserRecord = typeof UserRecord.Type;
export type Chosen = typeof Chosen.Type;
