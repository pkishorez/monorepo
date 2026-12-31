import { Effect, Exit, Layer, RcMap } from 'effect';
import { Films } from '../contract/index.js';
import type { FilmAsked } from '../contract/index.js';
import { makeFilm } from './film.js';

const KEPT_UNASKED = '10 minutes';

export const filmsLayer = (options: { readonly token: string | null }) =>
  Layer.effect(Films)(
    Effect.gen(function* () {
      const films = yield* RcMap.make({
        lookup: makeFilm(options),
        idleTimeToLive: KEPT_UNASKED,
      });
      return {
        film: (asked: FilmAsked) =>
          Effect.scoped(RcMap.get(films, asked)).pipe(
            Effect.onExit((exit) =>
              Exit.hasInterrupts(exit)
                ? Effect.void
                : RcMap.invalidate(films, asked),
            ),
          ),
      };
    }),
  );
