import { Effect, Schedule, Stream } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { KabukiSession } from '../../../../services/kabuki-session/contract/index.ts';
import type { RemoteShape } from './shared/index.ts';

const AGAIN = Schedule.spaced('2 seconds');

export const workers: WorkersOf<typeof RemoteShape> = {
  link: {
    while: ({ props }) => props.awake,
    run: (self) =>
      Effect.flatMap(KabukiSession, (session) =>
        Stream.runForEach(session.link(), (link) =>
          self.send({ _tag: 'Heard', link }),
        ),
      ).pipe(Effect.retry(AGAIN), Effect.ignore),
  },
};
