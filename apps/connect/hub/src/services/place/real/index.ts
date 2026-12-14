import { Effect, Layer } from 'effect';
import { isHubOnPhone } from '@kestack/connect-plugin-contract/shared';
import { LocalPages } from '@kestack/plugin-local-pages';
import { Place } from '../contract/index.ts';

const CONNECT = 'https://connect.kishore.app';

const here = () => (typeof location === 'undefined' ? '' : location.origin);

const connectOf = (given: string | undefined) =>
  given === undefined || given === '' ? CONNECT : new URL(given).origin;

export const placeLayer = Layer.effect(
  Place,
  Effect.gen(function* () {
    const support = yield* (yield* LocalPages).support;
    const phone =
      support._tag === 'Local' && isHubOnPhone(here()) ? support : null;
    return Place.of({
      phone,
      connect:
        phone === null ? here() : connectOf(import.meta.env.VITE_CONNECT_URL),
    });
  }),
).pipe(Layer.provide(LocalPages.layer));
