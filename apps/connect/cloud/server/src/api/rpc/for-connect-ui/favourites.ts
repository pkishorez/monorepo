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
  'Favourites.Save': (favourite) =>
    Effect.gen(function* () {
      yield* (yield* Favourites)
        .save(yield* userId, favourite)
        .pipe(Effect.mapError(refused));
    }),
  'Favourites.Move': ({ to, ...which }) =>
    Effect.gen(function* () {
      yield* (yield* Favourites).move(yield* userId, which, to);
    }),
  'Favourites.Remove': (which) =>
    Effect.gen(function* () {
      yield* (yield* Favourites).remove(yield* userId, which);
    }),
});
