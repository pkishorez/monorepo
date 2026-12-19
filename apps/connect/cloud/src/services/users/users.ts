import { DateTime, Effect } from 'effect';
import type { DatabaseError } from '@kestack/std-toolkit/db';
import { connectTable } from '../../db/index.ts';
import type { ComputerRecord, ConnectTable } from '../../db/index.ts';
import { Releases } from '../releases/index.ts';
import { ComputerRemoved } from './errors.ts';

const LONGEST_NAME = 200;
const LONGEST_WHY = 4000;

const { computers, users } = connectTable.entities;

const now = Effect.map(DateTime.now, DateTime.formatIso);

const because =
  (reason: DatabaseError['reason']['_tag']) => (error: DatabaseError) =>
    error.reason._tag === reason;

const chosenVersion = (userId: string) =>
  Effect.gen(function* () {
    const known = yield* users.get({ userId });
    if (known !== null) return known.value.connectVersion;
    const { version } = yield* (yield* Releases).latestConnect;
    yield* users.insert({ userId, connectVersion: version });
    return version;
  }).pipe(
    Effect.retry({ times: 1, while: because('ItemAlreadyExists') }),
    Effect.orDie,
  );

export const expectedVersions = (userId: string) =>
  Effect.gen(function* () {
    const releases = yield* Releases;
    const chosen = yield* releases.connect(yield* chosenVersion(userId));
    const { needsLauncher, ...connect } =
      chosen ?? (yield* releases.latestConnect);
    return { launcher: needsLauncher, connect };
  });

export const chooseConnect = (userId: string, connectVersion: string) =>
  users
    .getAndUpdate({ userId }, () => ({ connectVersion }))
    .pipe(
      Effect.catchIf(because('NoItemToUpdate'), () =>
        users.insert({ userId, connectVersion }),
      ),
      Effect.retry({ times: 1, while: because('ItemAlreadyExists') }),
      Effect.orDie,
    );

export const reportComputer = (
  userId: string,
  { computerId, name, why, ...said }: ComputerSaid,
) =>
  Effect.gen(function* () {
    const reported = {
      ...said,
      name: name.slice(0, LONGEST_NAME),
      why: why?.slice(0, LONGEST_WHY) ?? null,
      lastHeardAt: yield* now,
    };
    const kept = yield* computers
      .getAndUpdate({ userId, computerId }, ({ removedAt }) =>
        removedAt === null ? reported : {},
      )
      .pipe(
        Effect.catchIf(because('NoItemToUpdate'), () =>
          computers.insert({
            userId,
            computerId,
            ...reported,
            removedAt: null,
          }),
        ),
        Effect.retry({ times: 1, while: because('ItemAlreadyExists') }),
        Effect.orDie,
      );
    if (kept.value.removedAt !== null) return yield* new ComputerRemoved();
  });

export const removeComputer = (userId: string, computerId: string) =>
  Effect.flatMap(now, (removedAt) =>
    computers.getAndUpdate({ userId, computerId }, (computer) => ({
      removedAt: computer.removedAt ?? removedAt,
    })),
  ).pipe(Effect.orDie);

export const computersOf = (userId: string) =>
  computers.query('primary', { pk: { userId }, '>=': null }).pipe(
    Effect.map(({ items }) => items.map(({ value }) => value)),
    Effect.orDie,
  );

export type UsersNeed = ConnectTable | Releases;

type ComputerSaid = Omit<
  ComputerRecord,
  'userId' | 'lastHeardAt' | 'removedAt'
>;
