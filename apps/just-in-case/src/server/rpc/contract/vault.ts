import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Authz, type Guarded } from '@kestack/auth-toolkit';
import {
  Envelope,
  HandleNotFound,
  Letter,
  LinkNotFound,
  Me,
  Profile,
  Spot,
} from './records.ts';

export const VAULT_PATH = '/rpc/vault';

export const OPEN_PATH = '/rpc/open';

export const PROFILE_PATH = '/rpc/profile';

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
      opensAt: Schema.Finite,
      public: Schema.Boolean,
      recipients: Schema.Array(Schema.String),
    },
    success: Letter.entity,
  }),
  Rpc.make('Remove', {
    payload: { id: Schema.String },
    success: Letter.entity,
  }),
  Rpc.make('Me', { success: Me }),
  Rpc.make('Move', { payload: Spot }),
);

export const VaultApi: Guarded<typeof Rpcs> = Authz.required(Rpcs);

export const OpenApi = RpcGroup.make(
  Rpc.make('Open', {
    payload: { link: Schema.String },
    success: Envelope,
    error: LinkNotFound,
  }),
  Rpc.make('Profile', {
    payload: { handle: Schema.String },
    success: Profile,
    error: HandleNotFound,
  }),
);
