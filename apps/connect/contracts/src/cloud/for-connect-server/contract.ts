import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Authz } from '@kestack/auth-toolkit';
import { AboutCall } from '../../../about/index.ts';

export const PATH = '/rpc/for-connect-server';

export class Refused extends Schema.TaggedError<Refused>()('Refused', {
  why: Schema.String,
}) {}

const Online = Schema.TaggedStruct('Online', {
  address: Schema.String,
  key: Schema.String,
});

const Offline = Schema.TaggedStruct('Offline', { why: Schema.String });

const Status = Schema.Union([Online, Offline]);

const Computer = Schema.Struct({
  computerId: Schema.String,
  name: Schema.String,
  connectVersion: Schema.String,
  status: Status,
});

export const CloudForConnectServer = RpcGroup.make(
  AboutCall,
  Rpc.make('UpdateComputer', {
    payload: Computer,
    error: Refused,
  }).pipe(Authz.required),
);

export type Computer = typeof Computer.Type;
export type Status = typeof Status.Type;
