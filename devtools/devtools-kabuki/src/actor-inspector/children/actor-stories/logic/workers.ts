import { Effect, Schedule } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { KabukiSession } from '../../../../services/kabuki-session/contract/index.ts';
import type { StoriesShape } from './shared/index.ts';

const AGAIN = Schedule.spaced('2 seconds');

export const workers: WorkersOf<typeof StoriesShape> = {
  stories: {
    run: (self) =>
      Effect.flatMap(KabukiSession, (session) => session.stories()).pipe(
        Effect.retry(AGAIN),
        Effect.flatMap((stories) => self.send({ _tag: 'Listed', stories })),
        Effect.catch(() => Effect.void),
      ),
  },
};
