import { Schema } from 'effect';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

const Launcher = Schema.Struct({
  version: Schema.String,
  problem: Schema.NullOr(Schema.String),
});

const Online = Schema.Struct({
  _tag: Schema.Literal('Online'),
  address: Schema.String,
  key: Schema.String,
});

const Offline = Schema.Struct({
  _tag: Schema.Literal('Offline'),
  why: Schema.String,
});

const Connect = Schema.Struct({
  version: Schema.String,
  status: Schema.Union([Online, Offline]),
});

const RunningConnect = Schema.Struct({
  server: Schema.String,
  status: Schema.Union([Online, Offline]),
});

const AppOnComputer = Schema.Struct({
  id: Schema.String,
  state: Schema.Literals(['Running', 'Stopped']),
});

export const ComputerRecord = EntityESchema.make('Computer', 'computerId', {
  userId: Schema.String,
  signInId: Schema.String,
  name: Schema.String,
  state: Schema.Literals(['Running', 'Stopped', 'Removed']),
  lastHeardAt: Schema.String,
  launcher: Launcher,
  connect: Schema.NullOr(Connect),
  apps: Schema.Array(Schema.String),
})
  .evolve('v2', { apps: Schema.Array(AppOnComputer) }, (before) => ({
    ...before,
    apps: before.apps.map((id) => ({ id, state: 'Running' as const })),
  }))
  .evolve('v3', { connect: Schema.NullOr(RunningConnect) }, (before) => ({
    ...before,
    connect: null,
  }))
  .build();

export type ComputerRecord = typeof ComputerRecord.Type;
