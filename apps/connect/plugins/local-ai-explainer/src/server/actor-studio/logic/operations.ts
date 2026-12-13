import { Effect } from 'effect';
import { Studio } from '../../services/studio/contract/index.ts';
import type { StudioShape } from './shared/index.ts';
import type { OperationsOf } from '@kestack/kabuki/types';
export const operations = {
  edit: (_, { edit }) => Effect.flatMap(Studio, (studio) => studio.edit(edit)),
} satisfies OperationsOf<typeof StudioShape>;
