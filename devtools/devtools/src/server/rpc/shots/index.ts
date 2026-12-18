import { isAbsolute } from 'node:path';

import { Effect, Stream } from 'effect';

import { Shots } from '../../kabuki/services/shots/contract/index.js';
import { ShotsError, ShotsRpc } from '../contract/index.js';

const refused = (message: string) => new ShotsError({ message });

export const shotsRpcLive = ShotsRpc.toLayer({
  SaveShots: ({ story, atOnce, scale, ...wanted }) =>
    isAbsolute(wanted.folder)
      ? Stream.unwrap(
          Effect.map(Shots, (shots) =>
            shots.take({
              ...wanted,
              story: story ?? undefined,
              atOnce: atOnce ?? undefined,
              scale: scale ?? undefined,
            }),
          ),
        ).pipe(Stream.mapError(({ message }) => refused(message)))
      : Stream.fail(refused('The folder must be an absolute path.')),
});
