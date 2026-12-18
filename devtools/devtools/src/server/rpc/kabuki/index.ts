import { isAbsolute, join } from 'node:path';

import { Effect, Stream } from 'effect';

import { Shots } from '../../services/shots/contract/index.js';
import {
  ShotsError,
  KabukiRpc,
  type ShotEvent,
} from '../../contracts/kabuki/index.js';

const refused = (message: string) => new ShotsError({ message });

export const KabukiRpcLive = KabukiRpc.toLayer({
  SaveShots: ({ folder, story, atOnce, scale, ...wanted }) =>
    Stream.unwrap(
      Effect.gen(function* () {
        if (!isAbsolute(folder))
          return yield* refused('The folder must be an absolute path.');
        const shots = yield* Shots;
        return shots
          .take({
            ...wanted,
            folder,
            story: story ?? undefined,
            atOnce: atOnce ?? undefined,
            scale: scale ?? undefined,
          })
          .pipe(
            Stream.map((happened): ShotEvent =>
              happened._tag === 'Taken'
                ? {
                    _tag: 'Taken',
                    story: happened.story,
                    size: happened.size,
                    run: happened.run,
                    picture: join(
                      folder,
                      happened.size,
                      `${happened.story}.png`,
                    ),
                  }
                : happened,
            ),
            Stream.mapError(({ message }) => refused(message)),
          );
      }),
    ),
});
