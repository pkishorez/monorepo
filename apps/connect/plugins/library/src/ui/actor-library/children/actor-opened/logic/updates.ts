import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import type { OpenedShape } from './shared/index.ts';

export const init: InitOf<typeof OpenedShape> = ({ computer, id }) => ({
  model: {
    computer,
    id,
    tab: 'summary',
    version: null,
    file: null,
    broken: [],
  },
});

export const updates: UpdatesOf<typeof OpenedShape> = {
  TabPicked: ({ tab }) => ({ model: { tab } }),
  VersionPicked: ({ version }) => ({ model: { version } }),
  Started: ({ version }, { model }) =>
    model.version === null ? { model: { version } } : {},
  ShortenAsked: ({ choice }) => ({ emit: { _tag: 'TrimAsked', choice } }),
  ShortenStopped: () => ({ emit: { _tag: 'TrimCancelled' } }),
  RetryPressed: () => ({ emit: { _tag: 'RetryAsked' } }),
  Progressed: ({ watched }) => ({ emit: { _tag: 'Watched', watched } }),
  VideoEnded: () => ({
    emit: [{ _tag: 'Watched', watched: 1 }, { _tag: 'Ended' }],
  }),
  CopyOpened: ({ key, src }) => ({ model: { file: { key, src } } }),
  CopyBroken: ({ key }, { model }) => ({
    model: { broken: [...model.broken, key] },
  }),
};
