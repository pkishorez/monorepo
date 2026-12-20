import { isAbsolute } from 'node:path';

import { Effect, Stream } from 'effect';

import { Kabuki } from '../../kabuki/index.js';
import { Shots } from '../../kabuki/services/shots/contract/index.js';
import { ShotsError, ShotsRpc } from '../contract/index.js';

const refused = (message: string) => new ShotsError({ message });

const gone = () => Effect.fail(refused('The Fake App stopped.'));

export const shotsRpcLive = ShotsRpc.toLayer(
  Effect.gen(function* () {
    const kabuki = yield* Kabuki;
    const shots = yield* Shots;

    const fakeApp = (id: string) =>
      Effect.catchTag(
        Effect.fromNullishOr(kabuki.fakeApp(id)),
        'NoSuchElementError',
        gone,
      );

    return {
      SaveShots: ({ scene, atOnce, scale, ...wanted }) =>
        isAbsolute(wanted.folder)
          ? shots
              .take({
                ...wanted,
                scene: scene ?? undefined,
                alone: false,
                atOnce: atOnce ?? undefined,
                scale: scale ?? undefined,
              })
              .pipe(Stream.mapError(({ message }) => refused(message)))
          : Stream.fail(refused('The folder must be an absolute path.')),
      WatchShots: ({ id }) => kabuki.shots(id),
      BeginShots: ({ id, ...asked }) =>
        Effect.flatMap(fakeApp(id), ({ operations }) =>
          operations.beginShots(asked),
        ).pipe(Effect.catchTag('Stopped', gone)),
      EndShots: ({ id }) =>
        Effect.flatMap(fakeApp(id), ({ operations }) =>
          operations.endShots({}),
        ).pipe(Effect.catchTag('Stopped', gone)),
    };
  }),
);
