import { DateTime, Effect } from 'effect';
import { Authz } from '@kestack/auth-toolkit';
import type { CheckIn } from '@kestack/connect-contracts/cloud-server/for-launcher';
import type { Choice } from '@kestack/connect-contracts/cloud-server/for-cloud-ui';
import type {
  Computer,
  Status,
} from '@kestack/connect-contracts/cloud-server/for-connect-server';
import type { DatabaseError } from '@kestack/std-toolkit/db';
import { connectTable } from '../../db/index.ts';
import type { Chosen, ComputerRecord, ConnectTable } from '../../db/index.ts';
import type { Catalog } from '../catalog/index.ts';
import { Releases } from '../releases/index.ts';
import { ComputerStopped, NotChoosable } from './errors.ts';

const LONGEST_NAME = 200;
const LONGEST_WHY = 4000;
const LONGEST_REACH = 2000;

const { computers, users } = connectTable.entities;

const now = Effect.map(DateTime.now, DateTime.formatIso);

const because =
  (reason: DatabaseError['reason']['_tag']) => (error: DatabaseError) =>
    error.reason._tag === reason;

const clipped = (text: string, longest: number) => text.slice(0, longest);

export const readChosen = (userId: string) =>
  Effect.gen(function* () {
    const known = yield* users.get({ userId });
    if (known !== null) return known.value.chosen;
    const { version } = yield* (yield* Releases).latestConnect;
    const chosen: Chosen = { revision: 0, connect: version, apps: [] };
    yield* users.insert({ userId, chosen });
    return chosen;
  }).pipe(
    Effect.retry({ times: 1, while: because('ItemAlreadyExists') }),
    Effect.orDie,
  );

const expectedVersions = (userId: string) =>
  Effect.gen(function* () {
    const releases = yield* Releases;
    const chosen = yield* releases.connect((yield* readChosen(userId)).connect);
    const { needsLauncher, version, url, sha256 } =
      chosen ?? (yield* releases.latestConnect);
    return { launcher: needsLauncher, connect: { version, url, sha256 } };
  });

const choiceMoved = new NotChoosable({
  why: 'The choice changed since it was read: read it again, then choose',
});

export const writeChosen = (
  userId: string,
  { basedOn, connect, apps }: Choice,
) =>
  users
    .getAndUpdate(
      { userId },
      ({ chosen }) => ({
        chosen: { revision: chosen.revision + 1, connect, apps },
      }),
      { check: ({ chosen }) => chosen.revision === basedOn },
    )
    .pipe(
      Effect.catchIf(
        (error) => because('NoItemToUpdate')(error) && basedOn === 0,
        () => users.insert({ userId, chosen: { revision: 1, connect, apps } }),
      ),
      Effect.asVoid,
      Effect.catchIf(
        (error) =>
          because('CheckRefused')(error) ||
          because('NoItemToUpdate')(error) ||
          because('ItemAlreadyExists')(error),
        () => Effect.fail(choiceMoved),
      ),
      Effect.catchTag('DatabaseError', Effect.die),
    );

export const chooseConnect = (userId: string, connect: string) =>
  users
    .getAndUpdate({ userId }, ({ chosen }) => ({
      chosen: { ...chosen, revision: chosen.revision + 1, connect },
    }))
    .pipe(
      Effect.catchIf(because('NoItemToUpdate'), () =>
        users.insert({ userId, chosen: { revision: 0, connect, apps: [] } }),
      ),
      Effect.retry({ times: 1, while: because('ItemAlreadyExists') }),
      Effect.orDie,
    );

export const stoppedFor = (computer: ComputerRecord, signInId: string) =>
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

export type UsersNeed = ConnectTable | Releases | Catalog;

export const signedInComputer = Effect.map(Authz.User, (principal) =>
  principal.kind === 'session'
    ? { userId: principal.user.id, signInId: principal.session.id }
    : null,
);
