import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import type { Kept, PageShape } from './shared/index.ts';

export const init: InitOf<typeof PageShape> = (input) => ({
  model: input,
  state: { _tag: 'Recovering' },
});

const installed = (kept: Kept, acted: string | null = null) => ({
  _tag: 'Installed' as const,
  kept,
  acted,
});

export const recoveringUpdates: UpdatesOf<typeof PageShape, 'Recovering'> = {
  Recovered: ({ kept }) =>
    kept === null
      ? { state: { _tag: 'Installing' } }
      : { state: installed(kept), emit: { _tag: 'Kept', url: kept.url } },
};

export const installingUpdates: UpdatesOf<typeof PageShape, 'Installing'> = {
  Downloaded: ({ kept }) => ({
    state: installed(kept),
    emit: { _tag: 'Kept', url: kept.url },
  }),
  DownloadFailed: ({ why }) => ({
    state: { _tag: 'Missing', why },
    emit: { _tag: 'Missing', why },
  }),
};

export const installedUpdates: UpdatesOf<typeof PageShape, 'Installed'> = {
  CheckAsked: (_, { state }) => ({
    state: { _tag: 'Checking', kept: state.kept },
  }),
  UpdateAsked: (_, { state }) => ({
    state: { _tag: 'Updating', kept: state.kept, versions: null },
  }),
  VersionsMoved: ({ versions }, { state }) => ({
    state: { _tag: 'Updating', kept: state.kept, versions },
  }),
};

export const checkingUpdates: UpdatesOf<typeof PageShape, 'Checking'> = {
  Checked: ({ served }, { state }) => ({
    state:
      served === state.kept.version
        ? installed(state.kept)
        : { _tag: 'Newer', kept: state.kept, newer: served },
  }),
  CheckFailed: ({ why }, { state }) => ({
    state: { _tag: 'Failed', kept: state.kept, why },
  }),
};

const asked: UpdatesOf<typeof PageShape, 'Newer' | 'Failed'> = {
  CheckAsked: (_, { state }) => ({
    state: { _tag: 'Checking', kept: state.kept },
  }),
  UpdateAsked: (_, { state }) => ({
    state: { _tag: 'Updating', kept: state.kept, versions: null },
  }),
};

export const newerUpdates: UpdatesOf<typeof PageShape, 'Newer'> = asked;

export const failedUpdates: UpdatesOf<typeof PageShape, 'Failed'> = asked;

export const updatingUpdates: UpdatesOf<typeof PageShape, 'Updating'> = {
  Downloaded: ({ kept }, { state }) =>
    kept.version === state.kept.version
      ? { state: installed(kept, state.versions) }
      : {
          state: installed(kept, state.versions),
          emit: { _tag: 'Updated', url: kept.url },
        },
  DownloadFailed: ({ why }, { state }) => ({
    state: { _tag: 'Failed', kept: state.kept, why },
  }),
};
