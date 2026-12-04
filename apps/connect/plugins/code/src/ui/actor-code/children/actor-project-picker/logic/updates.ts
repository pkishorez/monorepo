import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { canUse, type ProjectPickerShape } from './shared/index.ts';

export const init: InitOf<typeof ProjectPickerShape> = () => ({
  model: { browsing: null },
});

export const updates: UpdatesOf<typeof ProjectPickerShape> = {
  ProjectChosen: ({ key, project }, data) =>
    canUse(data, key) ? { emit: { _tag: 'Picked', key, project } } : {},
  BrowseAsked: ({ key }, data) =>
    canUse(data, key) ? { model: { browsing: key } } : {},
  BrowseClosed: () => ({ model: { browsing: null } }),
  Dismissed: () => ({ emit: { _tag: 'Abandoned' } }),
};
