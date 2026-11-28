import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import type { TodosShape } from './shared/index.ts';

export const init: InitOf<typeof TodosShape> = () => ({
  model: { computers: [], heard: false },
});

export const updates: UpdatesOf<typeof TodosShape> = {
  ComputersChanged: ({ computers }) => ({ model: { computers, heard: true } }),
};
