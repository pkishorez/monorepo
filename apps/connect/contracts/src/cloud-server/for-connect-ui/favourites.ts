import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Authz } from '@kestack/auth-toolkit';
import { Refused } from './refused.ts';

const Setup = {
  computerId: Schema.String,
  agentId: Schema.String,
  kind: Schema.String,
  model: Schema.NullOr(Schema.String),
  effort: Schema.NullOr(Schema.String),
  speed: Schema.NullOr(Schema.String),
  webSearch: Schema.NullOr(Schema.Boolean),
};

export const Favourite = Schema.Struct({
  ...Setup,
  seenAs: Schema.Struct({ agent: Schema.String, model: Schema.String }),
});

export const Favourites = Schema.Struct({
  favourites: Schema.Array(Favourite),
});

export const FavouritesCalls = RpcGroup.make(
  Rpc.make('Get', { success: Favourites, error: Refused }).pipe(Authz.required),
  Rpc.make('Add', { payload: Favourite, error: Refused }).pipe(Authz.required),
  Rpc.make('Remove', { payload: Favourite, error: Refused }).pipe(
    Authz.required,
  ),
).prefix('Favourites.');

export const isSameSetup = (
  one: Omit<Favourite, 'seenAs'>,
  other: Omit<Favourite, 'seenAs'>,
) =>
  one.computerId === other.computerId &&
  one.agentId === other.agentId &&
  one.model === other.model &&
  one.effort === other.effort &&
  one.speed === other.speed &&
  one.webSearch === other.webSearch;

export type Favourite = typeof Favourite.Type;
