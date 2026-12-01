import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { canAdd, type VideoListShape } from './shared/index.ts';

export const init: InitOf<typeof VideoListShape> = () => ({
  model: { adding: false },
});

export const updates: UpdatesOf<typeof VideoListShape> = {
  Picked: ({ key, id }) => ({
    model: { adding: false },
    emit: { _tag: 'Opened', key, id },
  }),
  NewVideoOpened: (_, data) =>
    canAdd(data) ? { model: { adding: true } } : {},
  NewVideoClosed: () => ({ model: { adding: false } }),
  UpAsked: () => ({ emit: { _tag: 'Upped' } }),
  StatusAsked: ({ computer, instance }) => ({
    emit: { _tag: 'StatusOpened', computer, instance },
  }),
};
