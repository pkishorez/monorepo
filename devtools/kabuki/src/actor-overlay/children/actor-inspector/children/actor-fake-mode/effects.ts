import { Effect, Stream } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import { KabukiSession } from '../../../../../services/kabuki-session/contract/index.ts';
import { AGAIN } from '../../../../../server/rpc/contract/index.ts';
import type { FakeModeShape } from './shape.ts';

export const hearFakes = (self: SelfOf<typeof FakeModeShape>) =>
  Effect.flatMap(KabukiSession, (session) =>
    Stream.runForEach(session.world(), (fakes) =>
      self.send({ _tag: 'Heard', fakes }),
    ),
  ).pipe(Effect.retry(AGAIN), Effect.ignore);
