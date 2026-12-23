import { DateTime, Effect, Layer } from 'effect';
import type { Status } from '@kestack/connect-contracts/cloud-server/for-connect-server';
import { because, connectTable } from '../../../db/index.ts';
import type { ComputerRecord, ConnectTable } from '../../../db/index.ts';
import {
  ComputerNotStopped,
  Computers,
  ComputerUnknown,
} from '../contract/index.ts';
import type {
  AppOnComputer,
  Computer,
  WhichComputer,
} from '../contract/index.ts';

const LONGEST_NAME = 200;
const LONGEST_WHY = 4000;
const LONGEST_REACH = 2000;

const { computers } = connectTable.entities;

const now = Effect.map(DateTime.now, DateTime.formatIso);

const clippedStatus = (status: Status): Status =>
  status._tag === 'Online'
    ? {
        _tag: 'Online',
        address: status.address.slice(0, LONGEST_REACH),
        key: status.key.slice(0, LONGEST_REACH),
      }
    : { _tag: 'Offline', why: status.why.slice(0, LONGEST_WHY) };

const withApp = (
  apps: ReadonlyArray<AppOnComputer>,
  id: string,
  state: AppOnComputer['state'] | 'Removed',
) => {
  if (state === 'Removed') return apps.filter((app) => app.id !== id);
  const isHere = apps.some((app) => app.id === id);
  if (!isHere) return state === 'Running' ? [...apps, { id, state }] : apps;
  return apps.map((app) => (app.id === id ? { id, state } : app));
};

const change = (
  { userId, computerId }: WhichComputer,
  changed: (computer: ComputerRecord) => Partial<ComputerRecord>,
) =>
  computers
    .getAndUpdate({ userId, computerId }, changed, {
      check: ({ state }) => state !== 'Removed',
    })
    .pipe(
      Effect.catchIf(
        (error) =>
          because('NoItemToUpdate')(error) || because('CheckRefused')(error),
        () => Effect.fail(new ComputerUnknown()),
      ),
      Effect.catchTag('DatabaseError', Effect.die),
      Effect.asVoid,
    );

export const computersLayer = Layer.effect(Computers)(
  Effect.map(Effect.context<ConnectTable>(), (table): Computers['Service'] => ({
    launcherCheckedIn: (
      { userId, signInId },
      { computerId, name, launcherVersion, problem },
    ) =>
      Effect.gen(function* () {
        const heard = {
          signInId,
          lastHeardAt: yield* now,
          name: name.slice(0, LONGEST_NAME),
          launcher: {
            version: launcherVersion.slice(0, LONGEST_NAME),
            problem: problem?.slice(0, LONGEST_WHY) ?? null,
          },
        };
        const { value } = yield* computers
          .getAndUpdate({ userId, computerId }, (computer) => {
            if (computer.state === 'Running') return heard;
            if (computer.state === 'Stopped')
              return { ...heard, connect: null };
            return computer.signInId === signInId
              ? { lastHeardAt: heard.lastHeardAt }
              : { ...heard, state: 'Running' as const };
          })
          .pipe(
            Effect.catchIf(because('NoItemToUpdate'), () =>
              computers.insert({
                userId,
                computerId,
                state: 'Running',
                connect: null,
                apps: [],
                ...heard,
              }),
            ),
            Effect.retry({ times: 1, while: because('ItemAlreadyExists') }),
          );
        return value.state;
      }).pipe(Effect.orDie, Effect.provideContext(table)),

    connectCheckedIn: ({ userId }, { computerId, connectVersion, status }) =>
      Effect.gen(function* () {
        const lastHeardAt = yield* now;
        const connect = {
          version: connectVersion.slice(0, LONGEST_NAME),
          status: clippedStatus(status),
        };
        const { value } = yield* computers.getAndUpdate(
          { userId, computerId },
          ({ state }) =>
            state === 'Running'
              ? { lastHeardAt, connect }
              : { lastHeardAt, connect: null },
        );
        return { state: value.state, apps: value.apps };
      }).pipe(
        Effect.catchIf(because('NoItemToUpdate'), () =>
          Effect.fail(new ComputerUnknown()),
        ),
        Effect.catchTag('DatabaseError', Effect.die),
        Effect.provideContext(table),
      ),

    list: (userId) =>
      computers.query('primary', { pk: { userId }, '>=': null }).pipe(
        Effect.map(({ items }) =>
          items.flatMap(({ value }): ReadonlyArray<Computer> => {
            const { state } = value;
            return state === 'Removed' ? [] : [{ ...value, state }];
          }),
        ),
        Effect.orDie,
        Effect.provideContext(table),
      ),

    setApp: ({ app, state, ...which }) =>
      Effect.provideContext(
        change(which, ({ apps }) => ({ apps: withApp(apps, app, state) })),
        table,
      ),

    removeApp: (userId, app) =>
      Effect.gen(function* () {
        const { items } = yield* computers.query('primary', {
          pk: { userId },
          '>=': null,
        });
        yield* Effect.forEach(
          items.filter(({ value }) => value.apps.some(({ id }) => id === app)),
          ({ value: { computerId } }) =>
            change({ userId, computerId }, ({ apps }) => ({
              apps: withApp(apps, app, 'Removed'),
            })).pipe(Effect.catchTag('ComputerUnknown', () => Effect.void)),
          { concurrency: 'unbounded', discard: true },
        );
      }).pipe(Effect.orDie, Effect.provideContext(table)),

    stop: (which) =>
      Effect.provideContext(
        change(which, () => ({ state: 'Stopped' })),
        table,
      ),

    start: (which) =>
      Effect.provideContext(
        change(which, () => ({ state: 'Running' })),
        table,
      ),

    remove: ({ userId, computerId }) =>
      computers
        .getAndUpdate(
          { userId, computerId },
          () => ({ state: 'Removed' as const, connect: null, apps: [] }),
          { check: ({ state }) => state !== 'Running' },
        )
        .pipe(
          Effect.catchIf(because('NoItemToUpdate'), () =>
            Effect.fail(new ComputerUnknown()),
          ),
          Effect.catchIf(
            (error) =>
              error._tag === 'DatabaseError' && because('CheckRefused')(error),
            () => Effect.fail(new ComputerNotStopped()),
          ),
          Effect.catchTag('DatabaseError', Effect.die),
          Effect.asVoid,
          Effect.provideContext(table),
        ),
  })),
);
