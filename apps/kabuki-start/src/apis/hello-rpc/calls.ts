import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Authz } from '@kestack/auth-toolkit';
import { ownerOnly } from '../shared/access/index.ts';

export const HelloRpcs = RpcGroup.make(
  Rpc.make('Public', { success: Schema.String }),
  Rpc.make('Authenticated', { success: Schema.String }).pipe(Authz.required),
  Rpc.make('Authorized', { success: Schema.String }).pipe(ownerOnly),
);
