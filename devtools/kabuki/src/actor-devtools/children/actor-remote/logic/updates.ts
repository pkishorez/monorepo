import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import type { RemoteShape } from './shared/index.ts';

export const init: InitOf<typeof RemoteShape> = () => ({
  model: { link: { status: 'off', name: null, devtools: null } },
});

export const updates: UpdatesOf<typeof RemoteShape> = {
  Heard: ({ link }) => ({ model: { link } }),
};
