import { Effect } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { readSetup } from './commands.ts';
import { type ComputerPageShape, isLoadingOnline } from './shared/index.ts';

export const workers: WorkersOf<typeof ComputerPageShape> = {
  loading: {
    while: isLoadingOnline,
    run: (self) =>
      Effect.gen(function* () {
        const { model } = yield* self.get;
        const sent = yield* readSetup({
          account: model.account,
          computer: model.computer,
        }).pipe(
          Effect.map((setup) => ({ _tag: 'Loaded' as const, ...setup })),
          Effect.catch((away) =>
            Effect.succeed({
              _tag: 'LoadFailed' as const,
              why: away.why,
              tooOld: away.tooOld,
            }),
          ),
        );
        yield* self.send(sent);
      }),
  },
};
