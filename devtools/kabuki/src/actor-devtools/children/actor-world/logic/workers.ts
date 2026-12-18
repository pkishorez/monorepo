import { Effect, Schedule, Stream } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { KabukiSession } from '../../../../services/kabuki-session/contract/index.ts';
import type { WorldShape } from './shared/index.ts';

const AGAIN = Schedule.spaced('2 seconds');

export const workers: WorkersOf<typeof WorldShape> = {
  fakes: {
    while: ({ props }) => props.awake,
    run: (self) =>
      Effect.flatMap(KabukiSession, (session) =>
        Stream.runForEach(session.world(), (fakes) =>
          self.send({ _tag: 'Heard', fakes }),
        ),
      ).pipe(Effect.retry(AGAIN), Effect.ignore),
  },
  stories: {
    while: ({ props }) => props.awake,
    run: (self) =>
      Effect.flatMap(KabukiSession, (session) => session.stories()).pipe(
        Effect.flatMap((stories) => self.send({ _tag: 'Listed', stories })),
        Effect.retry(AGAIN),
        Effect.ignore,
      ),
  },
};
