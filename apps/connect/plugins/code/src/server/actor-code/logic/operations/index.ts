import type { OperationsOf } from '@kestack/kabuki/types';
import type { CodeShape } from '../shared/index.ts';
import { harnessOperations } from './harnesses.ts';
import { projectOperations } from './projects.ts';
import { runningOperations } from './running.ts';
import { sessionOperations } from './sessions.ts';

export const operations = {
  ...harnessOperations,
  ...projectOperations,
  ...sessionOperations,
  ...runningOperations,
} satisfies OperationsOf<typeof CodeShape>;
