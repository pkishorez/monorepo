import { Router } from '@kestack/kabuki/routing';
import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { instanceRouteOf, type TodosShape } from './shared/index.ts';

export const init: InitOf<typeof TodosShape> = () => ({
  model: { dropped: [] },
});

export const updates: UpdatesOf<typeof TodosShape> = {
  Dropped: ({ keys }) => ({ model: { dropped: keys } }),
  FirstFound: (at) => ({ command: Router.replace(instanceRouteOf(at)) }),
};
