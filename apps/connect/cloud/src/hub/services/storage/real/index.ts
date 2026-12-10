import { Effect, Layer, Schedule, Stream, SubscriptionRef } from 'effect';
import { Store } from '@kestack/std-toolkit/replica';
import { Databases } from '../../databases/contract/index.ts';
import {
  ClearFailed,
  type Kept,
  type KeptDatabase,
  type Persistence,
  Storage,
} from '../contract/index.ts';
import { bytesOf } from './size.ts';

const MEASURE_EVERY = '15 seconds';

const LISTING = 'listing·';

interface StorageManagerish {
  readonly estimate?: () => Promise<{ readonly usage?: number }>;
  readonly persisted?: () => Promise<boolean>;
  readonly persist?: () => Promise<boolean>;
}

const storage = (): StorageManagerish | undefined =>
  (globalThis.navigator as { readonly storage?: StorageManagerish } | undefined)
    ?.storage;

const estimate = Effect.promise(async () => {
  const found = storage();
  if (typeof found?.estimate !== 'function') return null;
  const answer: { readonly usage?: number } = await found.estimate
    .call(found)
    .catch(() => ({}));
  return typeof answer.usage === 'number' ? answer.usage : null;
});

const persisted = Effect.promise(async (): Promise<Persistence> => {
  const found = storage();
  if (typeof found?.persisted !== 'function') return 'unknown';
  return (await found.persisted.call(found).catch(() => null)) === true
    ? 'kept'
    : 'evictable';
});

const placeOf = (
  name: string,
  replica: string,
  device: string,
  doors: string,
): Omit<KeptDatabase, 'bytes'> | null => {
  if (name === device) return { name: 'device', account: null };
  if (name === doors) return { name: 'doors', account: null };
  const listing = `${replica}/${LISTING}`;
  return name.startsWith(listing)
    ? { name: 'listing', account: name.slice(listing.length) }
    : null;
};

export const storageLayer = Layer.effect(
  Storage,
  Effect.gen(function* () {
    const databases = yield* Databases;
    const store = yield* Store;
    const asked = yield* SubscriptionRef.make({ refused: false, round: 0 });
    const names = {
      replica: databases.nameOf('replica'),
      device: databases.nameOf('device'),
      doors: databases.nameOf('doors'),
    };
    const measured = Effect.promise(async () => {
      const factory = globalThis.indexedDB;
      if (factory === undefined || typeof factory.databases !== 'function')
        return [];
      const found: Array<KeptDatabase> = [];
      for (const { name } of await factory.databases().catch(() => [])) {
        if (name === undefined) continue;
        const place = placeOf(name, names.replica, names.device, names.doors);
        if (place !== null)
          found.push({ ...place, bytes: await bytesOf(factory, name) });
      }
      return found;
    });
    const measure = Effect.gen(function* () {
      const kept = yield* persisted;
      const { refused } = yield* SubscriptionRef.get(asked);
      return {
        estimate: yield* estimate,
        persistence: kept === 'evictable' && refused ? 'refused' : kept,
        databases: yield* measured,
      } satisfies Kept;
    });
    return Storage.of({
      kept: SubscriptionRef.changes(asked).pipe(
        Stream.switchMap(() =>
          Stream.fromEffectSchedule(measure, Schedule.spaced(MEASURE_EVERY)),
        ),
      ),
      persist: Effect.gen(function* () {
        const found = storage();
        const granted =
          typeof found?.persist === 'function' &&
          (yield* Effect.promise(() =>
            found.persist!.call(found).catch(() => false),
          ));
        yield* SubscriptionRef.update(asked, ({ round }) => ({
          refused: !granted,
          round: round + 1,
        }));
      }),
      clear: store.prune([]).pipe(
        Effect.mapError(
          (error) => new ClearFailed({ why: String(error.message) }),
        ),
        Effect.andThen(Effect.sync(() => globalThis.location?.reload())),
      ),
    });
  }),
);
