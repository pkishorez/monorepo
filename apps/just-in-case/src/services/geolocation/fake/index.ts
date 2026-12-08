import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { Time } from '../../time/contract/index.ts';
import { Geolocation, LocationRefused } from '../contract/index.ts';
import { pointOf, unknownPlace } from './places.ts';

export { pointOf, unknownPlace } from './places.ts';

const Permission = Schema.Literals([
  'granted',
  'prompt',
  'denied',
  'unavailable',
]);

const GeolocationState = Schema.Struct({
  permission: Permission,
  lat: Schema.Finite,
  lng: Schema.Finite,
  paused: Schema.Array(Schema.String),
});

const ACCURACY = 12;

export const geolocation = Fake.make({
  name: 'geolocation',
  state: GeolocationState,
  initial: { permission: 'prompt', ...pointOf('Kings Cross')!, paused: [] },
  controls: {
    YouMove: Fake.control(
      GeolocationState,
      Schema.Struct({ place: Schema.String }).annotate({
        description:
          'This device moves to a place: a name such as Camden, Greenwich, Paris or Tokyo, or lat,lng. While location is on, the app sees the new position at once.',
      }),
      ({ place }, state) => {
        const point = pointOf(place);
        return point === null
          ? Effect.fail(unknownPlace(place))
          : SubscriptionRef.update(state, (now) => ({ ...now, ...point }));
      },
    ),
    SetPermission: Fake.control(
      GeolocationState,
      Schema.Struct({ permission: Permission }).annotate({
        description:
          'What the browser says about location from now on: prompt asks the next time the app wants it and holds the question until this answers it; granted or denied answer it; unavailable is a device with no way to find itself.',
      }),
      ({ permission }, state) =>
        SubscriptionRef.update(state, (now) => ({ ...now, permission })),
    ),
  },
  layer: (state) =>
    Layer.effect(
      Geolocation,
      Effect.gen(function* () {
        const time = yield* Time;
        const answered = SubscriptionRef.changes(state).pipe(
          Stream.filter(({ permission }) => permission !== 'prompt'),
        );
        return Geolocation.of({
          paused: (account) =>
            Effect.map(SubscriptionRef.get(state), ({ paused }) =>
              paused.includes(account),
            ),
          setPaused: (account, pause) =>
            SubscriptionRef.update(state, (now) => ({
              ...now,
              paused: [
                ...now.paused.filter((each) => each !== account),
                ...(pause ? [account] : []),
              ],
            })),
          permission: Effect.map(
            SubscriptionRef.get(state),
            ({ permission }) => permission,
          ),
          watch: answered.pipe(
            Stream.changesWith(
              (a, b) =>
                a.permission === b.permission &&
                a.lat === b.lat &&
                a.lng === b.lng,
            ),
            Stream.mapEffect(({ permission, lat, lng }) =>
              permission === 'granted'
                ? Effect.map(time.now, (at) => ({
                    lat,
                    lng,
                    accuracy: ACCURACY,
                    at,
                  }))
                : Effect.fail(
                    new LocationRefused({
                      reason:
                        permission === 'denied' ? 'denied' : 'unavailable',
                    }),
                  ),
            ),
          ),
        });
      }),
    ),
});
