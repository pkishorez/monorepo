import { Schema } from 'effect';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

const LauncherSaid = Schema.Struct({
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

const ConnectSaid = Schema.Struct({
  name: Schema.String,
  version: Schema.String,
  status: Schema.Union([Online, Offline]),
});

const Asked = Schema.Struct({
  _tag: Schema.Literal('Asked'),
  signInId: Schema.String,
  askedAt: Schema.String,
});

const Heard = Schema.Struct({
  _tag: Schema.Literal('Heard'),
  signInId: Schema.String,
  askedAt: Schema.String,
  heardAt: Schema.String,
});

export const ComputerRecord = EntityESchema.make('Computer', 'computerId', {
  userId: Schema.String,
  signInId: Schema.String,
  lastHeardAt: Schema.String,
  launcher: Schema.NullOr(LauncherSaid),
  connect: Schema.NullOr(ConnectSaid),
  stop: Schema.NullOr(Schema.Union([Asked, Heard])),
}).build();

export type ComputerRecord = typeof ComputerRecord.Type;
