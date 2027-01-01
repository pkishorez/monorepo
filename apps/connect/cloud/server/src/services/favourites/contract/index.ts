import { Context, Data } from 'effect';
import type { Effect } from 'effect';
import type {
  Favourite,
  WhichFavourite,
} from '@kestack/connect-contracts/cloud-server/for-connect-ui';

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
    readonly save: (
      userId: string,
      favourite: Favourite,
    ) => Effect.Effect<void, TooManyFavourites>;
    readonly move: (
      userId: string,
      which: WhichFavourite,
      to: number,
    ) => Effect.Effect<void>;
    readonly remove: (
      userId: string,
      which: WhichFavourite,
    ) => Effect.Effect<void>;
  }
>()('Cloud/service/Favourites') {}
