import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Authz } from '@kestack/auth-toolkit';
import { AboutCall } from '../../../about/index.ts';

export const PATH = '/rpc/for-launcher';

export class Refused extends Schema.TaggedError<Refused>()('Refused', {
  why: Schema.String,
}) {}

const CheckIn = Schema.Struct({
  computerId: Schema.String,
  name: Schema.String,
  launcherVersion: Schema.String,
  problem: Schema.NullOr(Schema.String),
});

const Run = Schema.TaggedStruct('Run', {
  launcherRevision: Schema.Finite,
  connect: Schema.Struct({
    url: Schema.String,
    sha256: Schema.String,
  }),
});

const Stop = Schema.TaggedStruct('Stop', {});

const SignOut = Schema.TaggedStruct('SignOut', { why: Schema.String });

const Answer = Schema.Union([Run, Stop, SignOut]);

const Computer = RpcGroup.make(
  Rpc.make('CheckIn', {
    payload: CheckIn,
    success: Answer,
    error: Refused,
  }).pipe(Authz.required),
).prefix('Computer.');

export const CloudServerForLauncher = RpcGroup.make(
  AboutCall.pipe(Authz.public),
).merge(Computer);

export type CheckIn = typeof CheckIn.Type;
export type CheckInAnswer = typeof Answer.Type;
