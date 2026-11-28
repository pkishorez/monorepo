import { Effect, Stream } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { Account } from '../../../../capabilities/account/contract/index.ts';
import type { ComputerShape } from './shared/index.ts';

export const workers: WorkersOf<typeof ComputerShape> = {
  account: {
    run: (self) =>
      Effect.flatMap(Account, ({ state }) =>
        Stream.runForEach(state, (account) =>
          self.send({ _tag: 'AccountRead', account }),
        ),
      ),
  },
};
