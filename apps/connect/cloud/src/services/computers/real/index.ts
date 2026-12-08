import { Effect, Layer, Schedule, Stream } from 'effect';
import { isOnline } from '@kestack/connect/heartbeat';
import { client } from '@kestack/rpc-toolkit/rpc/http';
import { versionedClient } from '@kestack/rpc-toolkit/rpc/version-gap';
import { AppApi, APP_PATH } from '../../../server/rpc/app/contract/index.ts';
import { Computers, type Listing } from '../contract/index.ts';

const LIST_EVERY = '5 seconds';

const origin = () => (typeof location === 'undefined' ? '' : location.origin);

const sameListing = (one: Listing, other: Listing) =>
  JSON.stringify(one) === JSON.stringify(other);

export const computersLayer = Layer.effect(
  Computers,
  Effect.gen(function* () {
    const cloud = yield* versionedClient(AppApi);
    const listed: Effect.Effect<Listing> = cloud.List().pipe(
      Effect.map((connections) => ({
        _tag: 'Listed' as const,
        computers: connections.map((connection) => ({
          id: connection.id,
          name: connection.displayName ?? connection.name,
          online: isOnline(connection, Date.now()),
        })),
      })),
      Effect.catch((error) =>
        Effect.succeed({
          _tag: 'Unreachable' as const,
          reason: `Could not list your Computers: ${error.message}`,
        }),
      ),
    );
    return Computers.of({
      of: () =>
        Stream.fromEffectSchedule(listed, Schedule.spaced(LIST_EVERY)).pipe(
          Stream.changesWith(sameListing),
        ),
    });
  }),
).pipe(Layer.provide(client(AppApi, { url: `${origin()}${APP_PATH}` })));
