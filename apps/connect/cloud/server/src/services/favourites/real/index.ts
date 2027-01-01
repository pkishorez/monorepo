import { Effect, Layer } from 'effect';
import {
  isSameFavourite,
  withFavourite,
  withFavouriteAt,
  withoutFavourite,
} from '@kestack/connect-contracts/cloud-server/for-connect-ui';
import type { Favourite } from '@kestack/connect-contracts/cloud-server/for-connect-ui';
import { because, connectTable } from '../../../db/index.ts';
import type { ConnectTable } from '../../../db/index.ts';
import { Favourites, TooManyFavourites } from '../contract/index.ts';

const MOST = 50;
const LONGEST = 200;

const { users } = connectTable.entities;

const clipped = (text: string) => text.slice(0, LONGEST);

const clippedOrNone = (text: string | null) =>
  text === null ? null : clipped(text);

const clippedFavourite = (favourite: Favourite): Favourite => ({
  computerId: clipped(favourite.computerId),
  agentId: clipped(favourite.agentId),
  model: clipped(favourite.model),
  effort: clippedOrNone(favourite.effort),
  speed: clippedOrNone(favourite.speed),
  seenAs: {
    agent: clipped(favourite.seenAs.agent),
    model: clipped(favourite.seenAs.model),
  },
});

const change = (
  userId: string,
  changed: (now: ReadonlyArray<Favourite>) => ReadonlyArray<Favourite>,
) =>
  users
    .getAndUpdate({ userId }, ({ favourites }) => ({
      favourites: changed(favourites),
    }))
    .pipe(
      Effect.catchIf(because('NoItemToUpdate'), () =>
        users.insert({
          userId,
          release: null,
          apps: {},
          favourites: changed([]),
        }),
      ),
      Effect.retry({ times: 1, while: because('ItemAlreadyExists') }),
      Effect.map(({ value }) => value.favourites),
      Effect.orDie,
    );

export const favouritesLayer = Layer.effect(Favourites)(
  Effect.gen(function* () {
    const table = yield* Effect.context<ConnectTable>();
    return {
      list: (userId) =>
        users.get({ userId }).pipe(
          Effect.map((found) => found?.value.favourites ?? []),
          Effect.orDie,
          Effect.provide(table),
        ),
      save: (userId, favourite) => {
        const saved = clippedFavourite(favourite);
        const isThere = (now: ReadonlyArray<Favourite>) =>
          now.some((one) => isSameFavourite(one, saved));
        return change(userId, (now) =>
          now.length >= MOST && !isThere(now) ? now : withFavourite(now, saved),
        ).pipe(
          Effect.filterOrFail(isThere, () => new TooManyFavourites()),
          Effect.asVoid,
          Effect.provide(table),
        );
      },
      move: (userId, which, to) =>
        change(userId, (now) => withFavouriteAt(now, which, to)).pipe(
          Effect.asVoid,
          Effect.provide(table),
        ),
      remove: (userId, which) =>
        change(userId, (now) => withoutFavourite(now, which)).pipe(
          Effect.asVoid,
          Effect.provide(table),
        ),
    };
  }),
);
