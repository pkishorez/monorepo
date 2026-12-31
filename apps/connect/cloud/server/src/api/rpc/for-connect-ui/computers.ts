import { DateTime, Effect } from 'effect';
import { ComputersCalls } from '@kestack/connect-contracts/cloud-server/for-connect-ui';
import { Computers } from '../../../services/computers/contract/index.ts';
import { userId } from '../shared/index.ts';
import { computerStatus } from './computer-status.ts';
import { refused } from './shared.ts';

export const computersHandlers = ComputersCalls.toLayer({
  'Computers.Get': () =>
    Effect.gen(function* () {
      const computers = yield* (yield* Computers).list(yield* userId);
      const now = DateTime.toEpochMillis(yield* DateTime.now);
      return {
        computers: computers.map((computer) => ({
          computerId: computer.computerId,
          name: computer.name,
          status: computerStatus(computer, now),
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
