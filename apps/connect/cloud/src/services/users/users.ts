import { DateTime, Effect } from 'effect';
import { Authz } from '@kestack/auth-toolkit';
import type { CheckIn } from '@kestack/connect-contracts/cloud/for-launcher';
import type {
  Computer,
  Status,
} from '@kestack/connect-contracts/cloud/for-connect-server';
import type { DatabaseError } from '@kestack/std-toolkit/db';
import { connectTable } from '../../db/index.ts';
import type { ComputerRecord, ConnectTable } from '../../db/index.ts';
import { Releases } from '../releases/index.ts';
import { ComputerStopped } from './errors.ts';

const LONGEST_NAME = 200;
const LONGEST_WHY = 4000;
const LONGEST_REACH = 2000;

const { computers, users } = connectTable.entities;

const now = Effect.map(DateTime.now, DateTime.formatIso);

const because =
  (reason: DatabaseError['reason']['_tag']) => (error: DatabaseError) =>
    error.reason._tag === reason;

const clipped = (text: string, longest: number) => text.slice(0, longest);

const chosenVersion = (userId: string) =>
  Effect.gen(function* () {
    const known = yield* users.get({ userId });
    if (known !== null) return known.value.chosenConnect;
    const { version } = yield* (yield* Releases).latestConnect;
    yield* users.insert({ userId, chosenConnect: version });
    return version;
  }).pipe(
    Effect.retry({ times: 1, while: because('ItemAlreadyExists') }),
    Effect.orDie,
  );

const expectedVersions = (userId: string) =>
  Effect.gen(function* () {
    const releases = yield* Releases;
    const chosen = yield* releases.connect(yield* chosenVersion(userId));
    const { needsLauncher, ...connect } =
      chosen ?? (yield* releases.latestConnect);
    return { launcher: needsLauncher, connect };
  });

export const chooseConnect = (userId: string, chosenConnect: string) =>
  users
    .getAndUpdate({ userId }, () => ({ chosenConnect }))
    .pipe(
      Effect.catchIf(because('NoItemToUpdate'), () =>
        users.insert({ userId, chosenConnect }),
      ),
      Effect.retry({ times: 1, while: because('ItemAlreadyExists') }),
      Effect.orDie,
    );

const stoppedFor = (computer: ComputerRecord, signInId: string) =>
  computer.stop?.signInId === signInId;

type Heard = Pick<ComputerRecord, 'signInId' | 'lastHeardAt'> &
  (Pick<ComputerRecord, 'launcher'> | Pick<ComputerRecord, 'connect'>);

const heardStop = (
  stop: NonNullable<ComputerRecord['stop']>,
  heardAt: string,
) =>
  stop._tag === 'Heard' ? stop : ({ ...stop, _tag: 'Heard', heardAt } as const);

const heardFrom = (
  userId: string,
  computerId: string,
  heard: Heard,
): Effect.Effect<ComputerRecord, never, ConnectTable> =>
  computers
    .getAndUpdate({ userId, computerId }, (computer) =>
      computer.stop !== null && stoppedFor(computer, heard.signInId)
        ? { stop: heardStop(computer.stop, heard.lastHeardAt) }
        : { ...heard, stop: null },
    )
    .pipe(
      Effect.catchIf(because('NoItemToUpdate'), () =>
        computers.insert({
          userId,
          computerId,
          launcher: null,
          connect: null,
          stop: null,
          ...heard,
        }),
      ),
      Effect.retry({ times: 1, while: because('ItemAlreadyExists') }),
      Effect.map(({ value }) => value),
      Effect.orDie,
    );

export const checkIn = (
  userId: string,
  signInId: string,
  { computerId, launcherVersion, problem }: CheckIn,
) =>
  Effect.gen(function* () {
    const computer = yield* heardFrom(userId, computerId, {
      signInId,
      lastHeardAt: yield* now,
      launcher: {
        version: clipped(launcherVersion, LONGEST_NAME),
        problem: problem === null ? null : clipped(problem, LONGEST_WHY),
      },
    });
    if (stoppedFor(computer, signInId))
      return { _tag: 'Stop', why: new ComputerStopped().message } as const;
    return { _tag: 'Run', ...(yield* expectedVersions(userId)) } as const;
  });

const clippedStatus = (status: Status): Status =>
  status._tag === 'Online'
    ? {
        _tag: 'Online',
        address: clipped(status.address, LONGEST_REACH),
        key: clipped(status.key, LONGEST_REACH),
      }
    : { _tag: 'Offline', why: clipped(status.why, LONGEST_WHY) };

export const updateComputer = (
  userId: string,
  signInId: string,
  { computerId, name, connectVersion, status }: Computer,
) =>
  Effect.gen(function* () {
    const computer = yield* heardFrom(userId, computerId, {
      signInId,
      lastHeardAt: yield* now,
      connect: {
        name: clipped(name, LONGEST_NAME),
        version: clipped(connectVersion, LONGEST_NAME),
        status: clippedStatus(status),
      },
    });
    if (stoppedFor(computer, signInId)) return yield* new ComputerStopped();
  });

export const stopComputer = (userId: string, computerId: string) =>
  Effect.flatMap(now, (askedAt) =>
    computers.getAndUpdate({ userId, computerId }, (computer) =>
      stoppedFor(computer, computer.signInId)
        ? {}
        : {
            stop: {
              _tag: 'Asked',
              signInId: computer.signInId,
              askedAt,
            } as const,
          },
    ),
  ).pipe(Effect.orDie);

export const listComputers = (userId: string) =>
  computers.query('primary', { pk: { userId }, '>=': null }).pipe(
    Effect.map(({ items }) => items.map(({ value }) => value)),
    Effect.orDie,
  );

export type UsersNeed = ConnectTable | Releases;

export const signedInComputer = Effect.map(Authz.User, (principal) =>
  principal.kind === 'session'
    ? { userId: principal.user.id, signInId: principal.session.id }
    : null,
);
