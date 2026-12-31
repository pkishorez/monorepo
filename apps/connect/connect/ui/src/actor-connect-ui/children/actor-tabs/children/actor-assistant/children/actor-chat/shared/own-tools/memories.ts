import { MemorySeen } from '../../../../../../../../../replica/index.ts';
import { cardIn } from './card-in.ts';

const card = cardIn(
  MemorySeen,
  (memory) => ({ kind: 'Remembered', about: memory.memoryId, memory }) as const,
);

export const memoryTools = {
  remember: { title: 'Remember something', card },
  forget: { title: 'Forget something', card },
};
