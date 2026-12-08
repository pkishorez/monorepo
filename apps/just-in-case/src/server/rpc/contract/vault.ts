import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Authz, type Guarded } from '@kestack/auth-toolkit';
import { Envelope, Letter, LinkNotFound, Pulse, WaitDays } from './records.ts';

export const VAULT_PATH = '/rpc/vault';

export const OPEN_PATH = '/rpc/open';

const Rpcs = RpcGroup.make(
  Rpc.make('Letters', {
    payload: { after: Schema.NullOr(Letter.entity) },
    success: Schema.Array(Letter.entity),
    stream: true,
  }),
  Rpc.make('Save', {
    payload: {
      id: Schema.NullOr(Schema.String),
      to: Schema.String,
      body: Schema.String,
    },
    success: Letter.entity,
  }),
  Rpc.make('Remove', {
    payload: { id: Schema.String },
    success: Letter.entity,
  }),
  Rpc.make('Pulse', { success: Schema.NullOr(Pulse), stream: true }),
  Rpc.make('CheckIn', { success: Pulse }),
  Rpc.make('SetWait', { payload: { waitDays: WaitDays }, success: Pulse }),
);

export const VaultApi: Guarded<typeof Rpcs> = Authz.required(Rpcs);

export const OpenApi = RpcGroup.make(
  Rpc.make('Open', {
    payload: { link: Schema.String },
    success: Envelope,
    error: LinkNotFound,
  }),
);
