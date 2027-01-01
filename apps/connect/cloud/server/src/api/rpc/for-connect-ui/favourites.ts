import { Effect } from 'effect';
import { FavouritesCalls } from '@kestack/connect-contracts/cloud-server/for-connect-ui';
import { Favourites } from '../../../services/favourites/contract/index.ts';
import { userId } from '../shared/index.ts';
import { refused } from './shared.ts';

export const favouritesHandlers = FavouritesCalls.toLayer({
  'Favourites.Get': () =>
    Effect.gen(function* () {
      const favourites = yield* (yield* Favourites).list(yield* userId);
      return { favourites };
    }),
  'Favourites.Add': (favourite) =>
    Effect.gen(function* () {
      yield* (yield* Favourites)
        .add(yield* userId, favourite)
        .pipe(Effect.mapError(refused));
    }),
  'Favourites.Remove': (favourite) =>
    Effect.gen(function* () {
      yield* (yield* Favourites).remove(yield* userId, favourite);
    }),
});
