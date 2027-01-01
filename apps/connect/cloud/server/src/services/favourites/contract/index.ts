import { Context, Data } from 'effect';
import type { Effect } from 'effect';
import type { Favourite } from '@kestack/connect-contracts/cloud-server/for-connect-ui';

export class TooManyFavourites extends Data.TaggedError(
  'TooManyFavourites',
)<{}> {
  override readonly message =
    'You have as many favourites as fit. Remove one first.';
}

export class Favourites extends Context.Service<
  Favourites,
  {
    readonly list: (userId: string) => Effect.Effect<ReadonlyArray<Favourite>>;
    readonly add: (
      userId: string,
      favourite: Favourite,
    ) => Effect.Effect<void, TooManyFavourites>;
    readonly remove: (
      userId: string,
      favourite: Favourite,
    ) => Effect.Effect<void>;
  }
>()('Cloud/service/Favourites') {}
