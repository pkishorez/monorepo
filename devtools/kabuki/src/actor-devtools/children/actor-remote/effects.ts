import { Effect, Stream } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import { KabukiSession } from '../../../services/kabuki-session/contract/index.ts';
import type { RemoteShape } from './shape.ts';
import { AGAIN } from '../../../server/rpc/contract/index.ts';

export const hearLink = (self: SelfOf<typeof RemoteShape>) =>
  Effect.flatMap(KabukiSession, (session) =>
    Stream.runForEach(session.link(), (link) =>
      self.send({ _tag: 'Heard', link }),
    ),
  ).pipe(Effect.retry(AGAIN), Effect.ignore);
