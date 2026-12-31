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
  LocalInfo,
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
    : {
        ...status,
        why: status.why.slice(0, LONGEST_WHY),
      };

const clippedLocal = (local: LocalInfo): LocalInfo => ({
  id: local.id.slice(0, LONGEST_NAME),
  name: local.name.slice(0, LONGEST_NAME),
  icon: local.icon.slice(0, LONGEST_NAME),
  description: local.description.slice(0, LONGEST_WHY),
  folder: local.folder,
});

const withApp = (apps: ReadonlyArray<AppOnComputer>, added: AppOnComputer) =>
  apps.some(({ id }) => id === added.id)
    ? apps.map((app) => (app.id === added.id ? added : app))
    : [...apps, added];

const ofUser = (userId: string) =>
  Effect.map(
    computers.query('primary', { pk: { userId }, '>=': null }),
    ({ items }) =>
      items.flatMap(({ value }) => {
        const { state } = value;
        return state === 'Removed' ? [] : [{ ...value, state }];
      }),
  );

const primaryOf = (
  known: ReadonlyArray<
    Pick<ComputerRecord, 'computerId' | 'connectedAt' | 'primarySince'>
  >,
) =>
  known.toSorted(
    (one, other) =>
      (other.primarySince ?? '').localeCompare(one.primarySince ?? '') ||
      one.connectedAt.localeCompare(other.connectedAt),
  )[0]?.computerId;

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
              : {
                  ...heard,
                  state: 'Running' as const,
                  connectedAt: heard.lastHeardAt,
                };
          })
          .pipe(
            Effect.catchIf(because('NoItemToUpdate'), () =>
              computers.insert({
                userId,
                computerId,
                state: 'Running',
                connect: null,
                apps: [],
                connectedAt: heard.lastHeardAt,
                primarySince: null,
                ...heard,
              }),
            ),
            Effect.retry({ times: 1, while: because('ItemAlreadyExists') }),
          );
        return value.state;
      }).pipe(Effect.orDie, Effect.provideContext(table)),

    connectCheckedIn: ({ userId }, { computerId, serverSha256, status }) =>
      Effect.gen(function* () {
        const lastHeardAt = yield* now;
        const connect = {
          server: serverSha256.slice(0, LONGEST_NAME),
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
      ofUser(userId).pipe(
        Effect.map((known): ReadonlyArray<Computer> => {
          const primary = primaryOf(known);
          return known.map((computer) => ({
            ...computer,
            isPrimary: computer.computerId === primary,
          }));
        }),
        Effect.orDie,
        Effect.provideContext(table),
      ),

    addApp: ({ app: id, local, ...which }) =>
      Effect.provideContext(
        change(which, ({ apps }) => ({
          apps: withApp(apps, {
            id,
            state: 'Running',
            local: local && clippedLocal(local),
          }),
        })),
        table,
      ),

    setApp: ({ app: id, state, ...which }) =>
      Effect.provideContext(
        change(which, ({ apps }) => ({
          apps: apps.map((app) => (app.id === id ? { ...app, state } : app)),
        })),
        table,
      ),

    removeApp: ({ app, ...which }) =>
      Effect.provideContext(
        change(which, ({ apps }) => ({
          apps: apps.filter(({ id }) => id !== app),
        })),
        table,
      ),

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

    makePrimary: (which) =>
      Effect.flatMap(now, (primarySince) =>
        change(which, () => ({ primarySince })),
      ).pipe(Effect.provideContext(table)),

    remove: ({ userId, computerId }) =>
      computers
        .getAndUpdate(
          { userId, computerId },
          () => ({
            state: 'Removed' as const,
            connect: null,
            apps: [],
            primarySince: null,
          }),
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
