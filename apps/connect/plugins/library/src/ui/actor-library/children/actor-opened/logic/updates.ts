import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import type { OpenedShape } from './shared/index.ts';

export const init: InitOf<typeof OpenedShape> = ({ computer, id }) => ({
  model: {
    computer,
    id,
    tab: 'summary',
    cutting: false,
    version: null,
    file: null,
    broken: [],
  },
});

export const updates: UpdatesOf<typeof OpenedShape> = {
  TabPicked: ({ tab }) => ({ model: { tab } }),
  NotesLeft: () => ({ emit: { _tag: 'NotesClosed' } }),
  CutsOpened: () => ({ model: { cutting: true } }),
  CutsClosed: () => ({ model: { cutting: false } }),
  VersionPicked: ({ version }) => ({ model: { version } }),
  Started: ({ version }, { model }) =>
    model.version === null ? { model: { version } } : {},
  WantAsked: ({ want }) => ({ emit: { _tag: 'WantAsked', want } }),
  ShortenAsked: ({ choice }) => ({
    model: { version: 'original' },
    emit: { _tag: 'TrimAsked', choice },
  }),
  ShortenStopped: () => ({ emit: { _tag: 'TrimCancelled' } }),
  RetryPressed: () => ({ emit: { _tag: 'RetryAsked' } }),
  Minimized: () => ({ emit: { _tag: 'Minimized' } }),
  Expanded: () => ({ emit: { _tag: 'Expanded' } }),
  Closed: () => ({ emit: { _tag: 'Closed' } }),
  Asked: ({ ask }) => ({ emit: { _tag: 'Asked', ask } }),
  Progressed: ({ watched }) => ({ emit: { _tag: 'Watched', watched } }),
  VideoEnded: () => ({
    emit: [{ _tag: 'Watched', watched: 1 }, { _tag: 'Ended' }],
  }),
  CopyOpened: ({ key, src }) => ({ model: { file: { key, src } } }),
  CopyBroken: ({ key }, { model }) => ({
    model: { broken: [...model.broken, key] },
  }),
};
