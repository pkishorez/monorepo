import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Authz } from '@kestack/auth-toolkit';
import { Refused } from './refused.ts';

const Which = {
  computerId: Schema.String,
  agentId: Schema.String,
  model: Schema.String,
};

export const Favourite = Schema.Struct({
  ...Which,
  effort: Schema.NullOr(Schema.String),
  speed: Schema.NullOr(Schema.String),
  seenAs: Schema.Struct({ agent: Schema.String, model: Schema.String }),
});

export const Favourites = Schema.Struct({
  favourites: Schema.Array(Favourite),
});

export const FavouritesCalls = RpcGroup.make(
  Rpc.make('Get', { success: Favourites, error: Refused }).pipe(Authz.ownApps),
  Rpc.make('Save', { payload: Favourite, error: Refused }).pipe(Authz.ownApps),
  Rpc.make('Move', {
    payload: { ...Which, to: Schema.Finite },
    error: Refused,
  }).pipe(Authz.ownApps),
  Rpc.make('Remove', { payload: Which, error: Refused }).pipe(Authz.ownApps),
).prefix('Favourites.');

export const isSameFavourite = (one: WhichFavourite, other: WhichFavourite) =>
  one.computerId === other.computerId &&
  one.agentId === other.agentId &&
  one.model === other.model;

export const withFavourite = (
  all: ReadonlyArray<Favourite>,
  saved: Favourite,
): ReadonlyArray<Favourite> =>
  all.some((one) => isSameFavourite(one, saved))
    ? all.map((one) => (isSameFavourite(one, saved) ? saved : one))
    : [...all, saved];

export const withFavouriteAt = (
  all: ReadonlyArray<Favourite>,
  which: WhichFavourite,
  to: number,
): ReadonlyArray<Favourite> => {
  const moved = all.find((one) => isSameFavourite(one, which));
  return moved === undefined
    ? all
    : all.filter((one) => one !== moved).toSpliced(to, 0, moved);
};

export const withoutFavourite = (
  all: ReadonlyArray<Favourite>,
  which: WhichFavourite,
) => all.filter((one) => !isSameFavourite(one, which));

export type WhichFavourite = Pick<
  Favourite,
  'computerId' | 'agentId' | 'model'
>;
export type Favourite = typeof Favourite.Type;
