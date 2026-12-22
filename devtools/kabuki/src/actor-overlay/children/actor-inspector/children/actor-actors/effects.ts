import { Effect, Stream } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import { KabukiSession } from '../../../../../services/kabuki-session/contract/index.ts';
import { AGAIN } from '../../../../../server/rpc/contract/index.ts';
import type { ActorsShape } from './shape.ts';

type Self = SelfOf<typeof ActorsShape>;

export const hearOutline = (self: Self) =>
  Effect.flatMap(KabukiSession, (session) =>
    Stream.runForEach(session.outline(), (root) =>
      self.send({ _tag: 'Heard', root }),
    ),
  ).pipe(Effect.retry(AGAIN), Effect.ignore);

export const mark = (_: Self, address: string) =>
  Effect.flatMap(KabukiSession, (session) =>
    Stream.runDrain(session.mark({ address })),
  ).pipe(Effect.retry(AGAIN), Effect.ignore);

export const pickOnPage = (self: Self) =>
  Effect.flatMap(KabukiSession, (session) => session.pick()).pipe(
    Effect.orElseSucceed(() => ({ address: null })),
    Effect.flatMap(({ address }) => self.send({ _tag: 'Picked', address })),
  );
