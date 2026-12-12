import { Effect, Schedule } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { KabukiSession } from '../../../../services/kabuki-session/contract/index.ts';
import type { StoriesShape } from './shared/index.ts';

const AGAIN = Schedule.spaced('2 seconds');

export const workers: WorkersOf<typeof StoriesShape> = {
  stories: {
    run: (self) =>
      Effect.gen(function* () {
        const session = yield* KabukiSession;
        let last: string | undefined;
        const list = session.stories().pipe(
          Effect.flatMap((stories) => {
            const now = JSON.stringify(stories);
            if (now === last) return Effect.void;
            last = now;
            return self.send({ _tag: 'Listed', stories });
          }),
          Effect.catch(() => Effect.void),
        );
        yield* Effect.repeat(list, AGAIN);
      }),
  },
};
