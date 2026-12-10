import type { InitOf, InstanceOf, UpdatesOf } from '@kestack/kabuki/types';
import { keepTab } from './commands.ts';
import type { AccountShape } from './shared/index.ts';

type Model = InstanceOf<typeof AccountShape>['model'];

export const init: InitOf<typeof AccountShape> = ({ id }) => ({
  model: { id, tab: null, visited: [] },
});

const shown = (model: Model, tab: string) => ({
  tab,
  visited: model.visited.includes(tab)
    ? model.visited
    : [...model.visited, tab],
});

export const updates: UpdatesOf<typeof AccountShape> = {
  TabChosen: ({ tab }, { model }) => ({
    model: shown(model, tab),
    command: keepTab({ account: model.id, tab }),
  }),
  AccountChosen: ({ id }) => ({ emit: { _tag: 'AccountChosen', id } }),
  GoogleChosen: () => ({ emit: { _tag: 'GoogleChosen' } }),
  SignOutChosen: () => ({ emit: { _tag: 'SignOutChosen' } }),
  SignOutAllChosen: () => ({ emit: { _tag: 'SignOutAllChosen' } }),
};
