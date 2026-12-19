import type { OperationsOf } from '@kestack/kabuki/types';
import { Effect } from 'effect';
import type { ConnectShape } from './shared/index.ts';

export const operations = {
  reportReady: (self) => Effect.asVoid(self.send({ _tag: 'ReadyReported' })),
} satisfies OperationsOf<typeof ConnectShape>;
