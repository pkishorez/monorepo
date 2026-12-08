import { Effect, Schedule, Stream } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import type {
  Places,
  Spot,
} from '../../../../../../server/rpc/contract/index.ts';
import { Geolocation } from '../../../../../../services/geolocation/contract/index.ts';
import { Time } from '../../../../../../services/time/contract/index.ts';
import {
  Vault,
  type Author,
  type Pace,
} from '../../../../../../services/vault/contract/index.ts';
import { sharesWithAnyone, type PeopleShape } from './shared/index.ts';

const RETRY_EVERY = '5 seconds';

const SEND_EVERY = '3 seconds';

const HEARTBEAT = 30_000;

const MOVED_METRES = 5;

const EARTH_METRES = 6_371_000;

const radians = (degrees: number) => (degrees * Math.PI) / 180;

const metresBetween = (a: Spot, b: Spot) => {
  const dLat = radians(b.lat - a.lat);
  const dLng = radians(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(radians(a.lat)) *
      Math.cos(radians(b.lat)) *
      Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_METRES * Math.asin(Math.min(1, Math.sqrt(h)));
};

export const data = {
  places: {
    args: ({
      model,
      props,
    }: {
      readonly model: { readonly reader: Author };
      readonly props: { readonly shown: boolean };
    }) => ({
      reader: model.reader,
      pace: (props.shown ? 'live' : 'calm') as Pace,
    }),
    read: ({
      args,
      set,
    }: {
      readonly args: { readonly reader: Author; readonly pace: Pace };
      readonly set: (places: Places) => Effect.Effect<void>;
    }) =>
      Effect.flatMap(Vault, (vault) =>
        Stream.runForEach(vault.places(args.reader, args.pace), set),
      ).pipe(Effect.retry(Schedule.spaced(RETRY_EVERY)), Effect.orDie),
  },
  now: {
    read: ({ set }: { readonly set: (now: number) => Effect.Effect<void> }) =>
      Effect.flatMap(Time, ({ changes }) => Stream.runForEach(changes, set)),
  },
};

const remember = (paused: boolean) => ({
  run: (self: {
    readonly get: Effect.Effect<{
      readonly model: { readonly reader: Author };
    }>;
  }) =>
    Effect.gen(function* () {
      const { model } = yield* self.get;
      const geolocation = yield* Geolocation;
      yield* geolocation.setPaused(model.reader.account, paused);
    }),
});

export const checkingWorkers: WorkersOf<typeof PeopleShape, 'Checking'> = {
  permission: {
    run: (self) =>
      Effect.gen(function* () {
        const geolocation = yield* Geolocation;
        const { model } = yield* self.get;
        const permission = yield* geolocation.permission;
        const paused = yield* geolocation.paused(model.reader.account);
        yield* self.send({ _tag: 'PermissionFound', permission, paused });
      }),
  },
};

export const pausedWorkers: WorkersOf<typeof PeopleShape, 'Paused'> = {
  rememberPaused: remember(true),
};

export const onWorkers: WorkersOf<typeof PeopleShape, 'On'> = {
  forgetPaused: remember(false),
  publish: {
    each: (self) => (sharesWithAnyone(self) ? ['publish'] : []),
    run: (self) =>
      Effect.gen(function* () {
        const geolocation = yield* Geolocation;
        const vault = yield* Vault;
        const time = yield* Time;
        const { model } = yield* self.get;
        let latest: Spot | null = null;
        let sent: Spot | null = null;
        let sentAt = 0;
        const publish = (spot: Spot) =>
          Effect.gen(function* () {
            const at = yield* time.now;
            yield* vault.move(model.reader, spot);
            sent = spot;
            sentAt = at;
            yield* self.send({ _tag: 'Located', spot });
          }).pipe(Effect.catchTag('VaultUnavailable', () => Effect.void));
        const tick = Effect.gen(function* () {
          const spot = latest;
          if (spot === null) return;
          const at = yield* time.now;
          if (sent === null || metresBetween(sent, spot) > MOVED_METRES)
            return yield* publish(spot);
          if (at - sentAt >= HEARTBEAT) yield* publish({ ...spot, at });
        });
        yield* Stream.merge(
          geolocation.watch.pipe(Stream.map((spot) => ({ spot }))),
          Stream.tick(SEND_EVERY).pipe(Stream.map(() => ({ spot: null }))),
        ).pipe(
          Stream.runForEach(({ spot }) => {
            if (spot === null) return tick;
            latest = spot;
            return sent === null ? publish(spot) : Effect.void;
          }),
        );
      }).pipe(
        Effect.catchTag('LocationRefused', ({ reason }) =>
          self.send({ _tag: 'LocationRefused', reason }),
        ),
      ),
  },
};
