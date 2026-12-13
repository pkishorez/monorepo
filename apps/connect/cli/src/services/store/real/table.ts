import { Schema } from 'effect';
import { StdTable } from '@kestack/std-toolkit/db';
import { ESchema } from '@kestack/std-toolkit/eschema';

const table = StdTable.define('ke-connect').primary('pk', 'sk').build();

const KeptConnection = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  owner: Schema.Struct({ id: Schema.String, email: Schema.String }),
  cloud: Schema.String,
  startedAt: Schema.Finite,
});

export const ConnectionSchema = ESchema.make('Connection', {
  connection: Schema.NullOr(KeptConnection),
}).build();

const connection = table
  .singleEntity(ConnectionSchema)
  .default({ connection: null });

export const AuthWorkerSchema = ESchema.make('AuthWorker', {
  authWorker: Schema.NullOr(
    Schema.Struct({ cloud: Schema.String, url: Schema.String }),
  ),
}).build();

const authWorker = table
  .singleEntity(AuthWorkerSchema)
  .default({ authWorker: null });

export const ForcedSchema = ESchema.make('Forced', {
  plugins: Schema.Array(Schema.String),
}).build();

const forced = table.singleEntity(ForcedSchema).default({ plugins: [] });

export const AgentsOnSchema = ESchema.make('AgentsOn', {
  providers: Schema.Array(Schema.String),
}).build();

const agentsOn = table.singleEntity(AgentsOnSchema).default({ providers: [] });

const KeptModel = Schema.Struct({
  provider: Schema.String,
  model: Schema.String,
  effort: Schema.optionalKey(Schema.String),
});

export const ModelsSchema = ESchema.make('Models', {
  models: Schema.Array(KeptModel),
}).build();

const models = table.singleEntity(ModelsSchema).default({ models: [] });

export const keConnectTable = StdTable.make(table, {
  connection,
  authWorker,
  forced,
  agentsOn,
  models,
});
