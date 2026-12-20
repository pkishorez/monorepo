import { Effect, Schedule, Stream } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import { KabukiSession } from '../../../services/kabuki-session/contract/index.ts';
import type { RemoteShape } from './shape.ts';

export const hearLink = (self: SelfOf<typeof RemoteShape>) =>
  Effect.flatMap(KabukiSession, (session) =>
    Stream.runForEach(session.link(), (link) =>
      self.send({ _tag: 'Heard', link }),
    ),
  ).pipe(Effect.retry(Schedule.spaced('2 seconds')), Effect.ignore);
