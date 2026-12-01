import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { create, open } from './commands.ts';
import { canOpen, type FolderBrowserShape } from './shared/index.ts';

const HOME = '~';

export const init: InitOf<typeof FolderBrowserShape> = ({ key }) => ({
  model: {
    key,
    path: HOME,
    query: '',
    listing: null,
    unlisted: null,
    naming: false,
    busy: 'none',
    problem: null,
  },
});

export const updates: UpdatesOf<typeof FolderBrowserShape> = {
  FolderEntered: ({ path }, { model }) =>
    model.busy !== 'none' || path === model.listing?.path
      ? {}
      : {
          model: {
            path,
            query: '',
            listing: null,
            unlisted: null,
            naming: false,
            problem: null,
          },
        },
  QueryChanged: ({ query }, { model }) =>
    model.listing === null
      ? { model: { query } }
      : { model: { query, path: model.listing.path, unlisted: null } },
  NamingOpened: () => ({ model: { naming: true, problem: null } }),
  NamingClosed: () => ({ model: { naming: false } }),
  CreateAsked: ({ name }, data) => {
    const { model } = data;
    if (!canOpen(data) || model.listing === null) return {};
    return {
      model: { busy: 'creating', problem: null },
      command: create({ key: model.key, parent: model.listing.path, name }),
    };
  },
  OpenAsked: (_, data) => {
    const { model } = data;
    if (!canOpen(data) || model.listing === null) return {};
    return {
      model: { busy: 'opening', problem: null },
      command: open({ key: model.key, path: model.listing.path }),
    };
  },
  BackAsked: () => ({ emit: { _tag: 'WentBack' } }),
  Listed: ({ listing }) => ({ model: { listing, unlisted: null } }),
  Unlisted: ({ why }) => ({ model: { unlisted: why } }),
  Opened: ({ args, project, failed }) =>
    project === null
      ? { model: { busy: 'none', problem: failed } }
      : {
          model: { busy: 'none' },
          emit: { _tag: 'Opened', key: args.key, project },
        },
  Created: ({ listing, failed }) =>
    listing === null
      ? { model: { busy: 'none', problem: failed } }
      : {
          model: {
            busy: 'none',
            naming: false,
            path: listing.path,
            query: '',
            listing,
          },
        },
};
