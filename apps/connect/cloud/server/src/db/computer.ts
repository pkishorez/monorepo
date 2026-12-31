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

const StartingConnect = Schema.Struct({
  server: Schema.String,
  status: Schema.Union([
    Online,
    Schema.Struct({
      ...Offline.fields,
      isStarting: Schema.optionalKey(Schema.Boolean),
    }),
  ]),
});

const AppOnComputer = Schema.Struct({
  id: Schema.String,
  state: Schema.Literals(['Running', 'Stopped']),
});

const AppOrLocalApp = Schema.Struct({
  ...AppOnComputer.fields,
  local: Schema.NullOr(
    Schema.Struct({
      id: Schema.String,
      name: Schema.String,
      icon: Schema.String,
      description: Schema.String,
      folder: Schema.String,
    }),
  ),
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
  .evolve('v4', { apps: Schema.Array(AppOrLocalApp) }, (before) => ({
    ...before,
    apps: before.apps.map((app) => ({ ...app, local: null })),
  }))
  .evolve(
    'v5',
    {
      connectedAt: Schema.String,
      primarySince: Schema.NullOr(Schema.String),
    },
    (before) => ({ ...before, connectedAt: '', primarySince: null }),
  )
  .evolve('v6', { connect: Schema.NullOr(StartingConnect) }, (before) => before)
  .build();

export type ComputerRecord = typeof ComputerRecord.Type;
