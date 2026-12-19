import type { OperationsOf } from '@kestack/kabuki/types';
import { Effect } from 'effect';
import type { LauncherShape } from './shared/index.ts';

export const operations = {
  checkForUpdate: (self) => Effect.asVoid(self.send({ _tag: 'CheckAsked' })),
} satisfies OperationsOf<typeof LauncherShape>;
