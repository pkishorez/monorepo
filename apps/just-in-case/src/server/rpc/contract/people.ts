import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Authz, type Guarded } from '@kestack/auth-toolkit';
import { Inbox, Places, Sender, Spot } from './records.ts';

export const PEOPLE_PATH = '/rpc/people';

export const SHARED_PATH = '/rpc/shared';

const Rpcs = RpcGroup.make(
  Rpc.make('Invite', {
    payload: { emails: Schema.Array(Schema.String) },
  }),
  Rpc.make('Inbox', { success: Inbox }),
  Rpc.make('Answer', {
    payload: { from: Schema.String, accept: Schema.Boolean },
  }),
  Rpc.make('Share', {
    payload: { email: Schema.String, location: Schema.Boolean },
  }),
  Rpc.make('Places', { success: Places }),
);

export const PeopleApi: Guarded<typeof Rpcs> = Authz.required(Rpcs);

export const SharedApi = RpcGroup.make(
  Rpc.make('Shared', {
    payload: { account: Schema.String },
    success: Sender,
  }),
  Rpc.make('Whereabouts', {
    payload: { account: Schema.String },
    success: Schema.NullOr(Spot),
  }),
);
