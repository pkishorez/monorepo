import type { InitOf, InstanceOf, UpdatesOf } from '@kestack/kabuki/types';
import { keepTab } from './commands.ts';
import type { AccountShape, Computer, Plugin } from './shared/index.ts';

type Model = InstanceOf<typeof AccountShape>['model'];

export const init: InitOf<typeof AccountShape> = ({ id }) => ({
  model: { id, tab: null, visited: [] },
  state: { _tag: 'Loading' },
});

const listed = ({
  computers,
  plugins,
}: {
  readonly computers: ReadonlyArray<Computer>;
  readonly plugins: ReadonlyArray<Plugin>;
}) => ({
  state: { _tag: 'Listed' as const, computers, plugins, stale: null },
});

const unreachable = ({ reason }: { readonly reason: string }) => ({
  state: { _tag: 'Unreachable' as const, reason },
});

const shown = (model: Model, tab: string) => ({
  tab,
  visited: model.visited.includes(tab)
    ? model.visited
    : [...model.visited, tab],
});

export const updates: UpdatesOf<typeof AccountShape> = {
  TabRemembered: ({ tab }, { model }) =>
    tab === null || model.tab !== null ? {} : { model: shown(model, tab) },
  TabChosen: ({ tab }, { model }) => ({
    model: shown(model, tab),
    command: keepTab({ account: model.id, tab }),
  }),
  AccountChosen: ({ id }) => ({ emit: { _tag: 'AccountChosen', id } }),
  GoogleChosen: () => ({ emit: { _tag: 'GoogleChosen' } }),
  SignOutChosen: () => ({ emit: { _tag: 'SignOutChosen' } }),
  SignOutAllChosen: () => ({ emit: { _tag: 'SignOutAllChosen' } }),
};

export const waitingUpdates: UpdatesOf<
  typeof AccountShape,
  'Loading' | 'Unreachable'
> = { ComputersListed: listed, CloudUnreachable: unreachable };

export const listedUpdates: UpdatesOf<typeof AccountShape, 'Listed'> = {
  ComputersListed: ({ computers, plugins }, { state }) => ({
    state: { ...state, computers, plugins, stale: null },
  }),
  CloudUnreachable: ({ reason }, { state }) => ({
    state: { ...state, stale: reason },
  }),
};
