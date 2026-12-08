import { Effect, Layer, Option, Schedule, Stream } from 'effect';
import { isOnline } from '@kestack/connect/heartbeat';
import { client } from '@kestack/rpc-toolkit/rpc/http';
import { versionedClient } from '@kestack/rpc-toolkit/rpc/version-gap';
import { AppApi, APP_PATH } from '../../../server/rpc/app/contract/index.ts';
import { Computers } from '../contract/index.ts';

const LIST_EVERY = '5 seconds';

const origin = () => (typeof location === 'undefined' ? '' : location.origin);

export const computersLayer = Layer.effect(
  Computers,
  Effect.gen(function* () {
    const cloud = yield* versionedClient(AppApi);
    const listed = cloud.List().pipe(
      Effect.map((connections) =>
        connections.map((connection) => ({
          id: connection.id,
          name: connection.displayName ?? connection.name,
          online: isOnline(connection, Date.now()),
        })),
      ),
      Effect.tapError((error) =>
        Effect.logWarning('Could not list the Computers', error),
      ),
      Effect.option,
    );
    return Computers.of({
      of: () =>
        Stream.fromEffectSchedule(listed, Schedule.spaced(LIST_EVERY)).pipe(
          Stream.filter(Option.isSome),
          Stream.map(({ value }) => value),
        ),
    });
  }),
).pipe(Layer.provide(client(AppApi, { url: `${origin()}${APP_PATH}` })));
