import { Effect } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { Cloud } from '../../../../../../services/cloud/contract/index.ts';
import type { ComputersShape } from './shared/index.ts';

export const workers: WorkersOf<typeof ComputersShape> = {
  newComputer: {
    while: ({ model, props }) =>
      model.connecting || props.computers.length === 0,
    run: (self) =>
      Effect.gen(function* () {
        const cloud = yield* Cloud;
        const { model } = yield* self.get;
        yield* cloud.awaitComputer(model.account);
      }),
  },
};
