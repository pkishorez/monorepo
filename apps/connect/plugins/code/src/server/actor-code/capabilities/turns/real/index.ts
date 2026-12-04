import { Layer } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import type { CodeShape } from '../../../logic/shared/index.ts';
import { Turns } from '../contract/index.ts';

export const turnsOver = (self: SelfOf<typeof CodeShape>) =>
  Layer.succeed(
    Turns,
    Turns.of({
      started: (session, native) =>
        self.send({ _tag: 'Started', session, native }),
      refused: (session, why) => self.send({ _tag: 'Refused', session, why }),
      ended: (session, status) => self.send({ _tag: 'Ended', session, status }),
      steerTaken: (session) => self.send({ _tag: 'SteerTaken', session }),
      turnRead: (session) => self.send({ _tag: 'TurnRead', session }),
      steerRead: (session) => self.send({ _tag: 'SteerRead', session }),
      asked: (session, ids) =>
        self.send({ _tag: 'Asked', session, ids: [...ids] }),
    }),
  );
