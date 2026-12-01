import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { Router } from '@kestack/kabuki/routing';
import {
  hasInstances,
  projectRouteOf,
  type CodeShape,
} from './shared/index.ts';

export const init: InitOf<typeof CodeShape> = () => ({
  model: { picking: false, dropped: [] },
});

export const updates: UpdatesOf<typeof CodeShape> = {
  NewSessionAsked: (_, data) =>
    hasInstances(data) ? { model: { picking: true } } : {},
  PickerClosed: () => ({ model: { picking: false } }),
  ProjectPicked: ({ key, project }) => ({
    model: { picking: false },
    command: Router.push(projectRouteOf({ key, project })),
  }),
  Dropped: ({ keys }) => ({ model: { dropped: keys } }),
};
