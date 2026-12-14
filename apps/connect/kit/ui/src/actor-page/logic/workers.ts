import { Effect, Stream } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { Here } from '../../services/here/contract/index.js';
import { sessionHere } from '../../shared/index.js';
import { Transport } from '../../shared/index.js';
import {
  type PageShape,
  settlingOf,
  turnsOf,
  watchingOf,
} from './shared/index.js';

const QUIET = '2 seconds';

export const workers: WorkersOf<typeof PageShape> = {
  device: {
    run: (self) =>
      Effect.flatMap(Here, ({ device }) =>
        self.send({ _tag: 'DeviceKnown', device }),
      ),
  },
  aboutAsked: {
    run: (self) =>
      Effect.gen(function* () {
        const here = yield* Here;
        if (yield* here.aboutAsked)
          yield* self.send({ _tag: 'DrawerOpened', tab: 'about' });
      }),
  },
  hearing: {
    run: (self) =>
      Stream.runForEach(sessionHere, (session) =>
        self.send({ _tag: 'Heard', session }),
      ),
  },
  reaching: {
    run: (self) =>
      Effect.flatMap(Transport, ({ reach }) =>
        Stream.runForEach(reach, (now) =>
          self.send({ _tag: 'ReachChanged', reach: now }),
        ),
      ),
  },
  waiting: {
    while: ({ model }) => !model.waited,
    run: (self) =>
      Effect.andThen(Effect.sleep(QUIET), self.send({ _tag: 'Waited' })),
  },
  settling: {
    each: settlingOf,
    run: (self, computer) => self.send({ _tag: 'Settled', computer }),
  },
  watching: {
    each: watchingOf,
    run: (self, watch) =>
      self.send({
        _tag: 'Watched',
        computers: JSON.parse(watch) as ReadonlyArray<string>,
      }),
  },
  turning: {
    each: turnsOf,
    run: (self, to) =>
      self.send({ _tag: 'Turned', to: to as 'Shown' | 'Blank' }),
  },
};
