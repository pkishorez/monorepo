import { Cause, Effect } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { Disk } from '../../../../services/disk/contract/index.js';
import type { CopyShape } from './shared/index.js';

export const preparing: WorkersOf<typeof CopyShape, 'Preparing'> = {
  prepare: {
    run: (self) =>
      Effect.gen(function* () {
        const disk = yield* Disk;
        const { model, state } = yield* self.get;
        yield* disk
          .prepare({ key: model.key, title: state.title, path: state.path })
          .pipe(
            Effect.flatMap((record) => self.send({ _tag: 'Prepared', record })),
            Effect.catch(({ why }) =>
              self.send({ _tag: 'PrepareFailed', why }),
            ),
          );
      }),
  },
};

export const waiting: WorkersOf<typeof CopyShape, 'Waiting'> = {
  reach: {
    while: ({ props }) => props.online,
    run: (self) => self.send({ _tag: 'Reached' }),
  },
};

export const keeping: WorkersOf<typeof CopyShape, 'Keeping'> = {
  transfer: {
    run: (self) =>
      Effect.gen(function* () {
        const disk = yield* Disk;
        const { state } = yield* self.get;
        yield* disk
          .transfer(state.record, (progress) =>
            Effect.asVoid(self.send({ _tag: 'Progressed', progress })),
          )
          .pipe(
            Effect.flatMap((landed) =>
              landed === null
                ? self.send({ _tag: 'Vanished' })
                : self.send({ _tag: 'Landed', ...landed }),
            ),
            Effect.catchCause((cause) =>
              self.send({
                _tag: 'TransferFailed',
                why: whyOf(Cause.squash(cause)),
              }),
            ),
          );
      }),
  },
};

const whyOf = (found: unknown): string =>
  typeof found === 'object' && found !== null && 'why' in found
    ? String(found.why)
    : found instanceof Error
      ? found.message
      : 'The file could not be kept';
