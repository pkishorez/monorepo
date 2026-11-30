import { Effect, Stream } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { computersOf } from '@kestack/connect/plugin';
import { BotPlugin } from '../../../server/rpc/contract/index.ts';
import type { BotShape } from './shared/index.ts';

export const workers: WorkersOf<typeof BotShape> = {
  computers: {
    run: (self) =>
      Effect.flatMap(computersOf(BotPlugin), (computers) =>
        Stream.runForEach(computers, (now) =>
          self.send({
            _tag: 'ComputersChanged',
            computers: now.map(({ id, name, status, reachable }) => ({
              id,
              name,
              status,
              reachable,
            })),
          }),
        ),
      ),
  },
};
