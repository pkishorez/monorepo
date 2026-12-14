import { Effect, Layer } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import type { DirectorShape } from '../../../logic/shared/index.ts';
import { Log } from '../contract/index.ts';

export const log = (self: SelfOf<typeof DirectorShape>) =>
  Layer.succeed(
    Log,
    Log.of({
      record: (entry) => Effect.asVoid(self.send({ _tag: 'Logged', entry })),
    }),
  );
