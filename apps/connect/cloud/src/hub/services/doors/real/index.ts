import {
  Effect,
  Layer,
  PubSub,
  Schedule,
  Semaphore,
  Stream,
  SubscriptionRef,
} from 'effect';
import type { Tidy } from '@kestack/connect-protocol/frame';
import { IDB } from '@kestack/std-toolkit/db/idb';
import { Databases } from '../../databases/contract/index.ts';
import { Network } from '../../network/contract/index.ts';
import { Doors } from '../contract/index.ts';
import { deliver as byFrame, keep as keepByFrame } from './frame.ts';
import {
  delivered,
  keepAccounts,
  keepComputers,
  type Known,
  knownTo,
  opened,
} from './plans.ts';
import { doorsTable } from './table.ts';

const sameList = (one: ReadonlyArray<string>, other: ReadonlyArray<string>) =>
  one.join() === other.join();

const RETRY_EVERY = '1 minute';

const AFTER_OPENING = '5 seconds';

export const doorsWith = (deliver: Deliver, keep: Keep = keepByFrame) =>
  Layer.effect(
    Doors,
    Effect.gen(function* () {
      const databases = yield* Databases;
      const network = yield* Network;
      const table = IDB.bind(doorsTable, {
        database: databases.database('doors'),
        mode: 'disposable',
      }).layer;
      const kept = yield* doorsTable.entities.knownDoors.get().pipe(
        Effect.map(({ value }): Known => value.doors),
        Effect.provide(table),
        Effect.orElseSucceed((): Known => []),
      );
      const state = yield* SubscriptionRef.make(kept);
      const wake = yield* PubSub.unbounded<void>();
      const one = yield* Semaphore.make(1);
      const oneKeeps = yield* Semaphore.make(1);
      const change = (next: (doors: Known) => Known) =>
        Effect.gen(function* () {
          const was = yield* SubscriptionRef.get(state);
          const now = next(was);
          if (JSON.stringify(now) === JSON.stringify(was)) return false;
          yield* SubscriptionRef.set(state, now);
          yield* doorsTable.entities.knownDoors
            .set({ doors: now })
            .pipe(Effect.provide(table), Effect.ignore);
          return true;
        }).pipe(Semaphore.withPermit(one));
      const owe = (next: (doors: Known) => Known) =>
        Effect.flatMap(change(next), (changed) =>
          changed ? PubSub.publish(wake, undefined) : Effect.void,
        );
      const deliverAll = Effect.gen(function* () {
        for (const { plugin, owed } of yield* SubscriptionRef.get(state))
          yield* Effect.forEach(owed, (plan) =>
            deliver(plugin, plan).pipe(
              Effect.andThen(change((doors) => delivered(doors, plugin, plan))),
            ),
          ).pipe(
            Effect.catch((why) =>
              Effect.logWarning(`A Plan for the ${plugin} door waits: ${why}`),
            ),
          );
      });
      yield* Effect.forkScoped(
        network.online.pipe(
          Stream.switchMap((online) =>
            online
              ? Stream.merge(
                  Stream.succeed(undefined),
                  Stream.merge(
                    Stream.fromPubSub(wake),
                    Stream.fromSchedule(Schedule.spaced(RETRY_EVERY)),
                  ),
                ).pipe(Stream.mapEffect(() => deliverAll))
              : Stream.empty,
          ),
          Stream.runDrain,
        ),
      );
      return Doors.of({
        known: (account) =>
          SubscriptionRef.changes(state).pipe(
            Stream.map((doors) => knownTo(doors, account)),
            Stream.changesWith(sameList),
          ),
        opened: (plugin, account) =>
          Effect.asVoid(change((doors) => opened(doors, plugin, account))),
        keepAccounts: (keep) => owe((doors) => keepAccounts(doors, keep)),
        keepComputers: (plugin, account, keep) =>
          owe((doors) => keepComputers(doors, plugin, account, keep)),
        keepCode: (plugin) =>
          keep(plugin).pipe(
            Semaphore.withPermit(oneKeeps),
            Effect.delay(AFTER_OPENING),
            Effect.tapError((why) =>
              Effect.logWarning(`${plugin} is not ready offline: ${why}`),
            ),
          ),
      });
    }),
  );

export const doorsLayer = doorsWith(byFrame);

export type Keep = (plugin: string) => Effect.Effect<void, string>;

export type Deliver = (
  plugin: string,
  plan: Tidy,
) => Effect.Effect<void, string>;
