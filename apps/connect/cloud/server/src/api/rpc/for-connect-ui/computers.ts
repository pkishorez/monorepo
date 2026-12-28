import { Effect } from 'effect';
import { ComputersCalls } from '@kestack/connect-contracts/cloud-server/for-connect-ui';
import type { Status } from '@kestack/connect-contracts/cloud-server/for-connect-ui';
import { Computers } from '../../../services/computers/contract/index.ts';
import type { Computer } from '../../../services/computers/contract/index.ts';
import { userId } from '../shared/index.ts';
import { refused } from './shared.ts';

const computerStatus = ({ state, connect }: Computer): Status => {
  if (state === 'Stopped') return { _tag: 'Stopped' };
  return (
    connect?.status ?? {
      _tag: 'Offline',
      why: 'Connect starts on it within a minute',
    }
  );
};

export const computersHandlers = ComputersCalls.toLayer({
  'Computers.Get': () =>
    Effect.gen(function* () {
      const computers = yield* (yield* Computers).list(yield* userId);
      return {
        computers: computers.map((computer) => ({
          computerId: computer.computerId,
          name: computer.name,
          status: computerStatus(computer),
          serverSha256: computer.connect?.server ?? null,
          problem: computer.launcher.problem,
          lastHeardAt: computer.lastHeardAt,
          apps: computer.apps,
          isPrimary: computer.isPrimary,
        })),
      };
    }),
  'Computers.Start': ({ computerId }) =>
    Effect.gen(function* () {
      yield* (yield* Computers)
        .start({ userId: yield* userId, computerId })
        .pipe(Effect.mapError(refused));
    }),
  'Computers.Stop': ({ computerId }) =>
    Effect.gen(function* () {
      yield* (yield* Computers)
        .stop({ userId: yield* userId, computerId })
        .pipe(Effect.mapError(refused));
    }),
  'Computers.MakePrimary': ({ computerId }) =>
    Effect.gen(function* () {
      yield* (yield* Computers)
        .makePrimary({ userId: yield* userId, computerId })
        .pipe(Effect.mapError(refused));
    }),
  'Computers.Remove': ({ computerId }) =>
    Effect.gen(function* () {
      yield* (yield* Computers)
        .remove({ userId: yield* userId, computerId })
        .pipe(Effect.mapError(refused));
    }),
});
