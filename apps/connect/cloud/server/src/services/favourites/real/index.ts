import { Effect, Layer } from 'effect';
import { isSameSetup } from '@kestack/connect-contracts/cloud-server/for-connect-ui';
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
  kind: clipped(favourite.kind),
  model: clippedOrNone(favourite.model),
  effort: clippedOrNone(favourite.effort),
  speed: clippedOrNone(favourite.speed),
  webSearch: favourite.webSearch,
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
      add: (userId, favourite) => {
        const added = clippedFavourite(favourite);
        return change(userId, (now) =>
          now.length >= MOST || now.some((one) => isSameSetup(one, added))
            ? now
            : [...now, added],
        ).pipe(
          Effect.filterOrFail(
            (now) => now.some((one) => isSameSetup(one, added)),
            () => new TooManyFavourites(),
          ),
          Effect.asVoid,
          Effect.provide(table),
        );
      },
      remove: (userId, favourite) =>
        change(userId, (now) =>
          now.filter((one) => !isSameSetup(one, favourite)),
        ).pipe(Effect.asVoid, Effect.provide(table)),
    };
  }),
);
