import type { InitOf, InstanceOf, UpdatesOf } from '@kestack/kabuki/types';
import { handLink, keepTab } from './commands.ts';
import { PLUGIN_TAB } from './shared/index.ts';
import type { AccountShape } from './shared/index.ts';

type Model = InstanceOf<typeof AccountShape>['model'];

export const init: InitOf<typeof AccountShape> = ({ id }) => ({
  model: {
    id,
    tab: null,
    visited: [],
    linked: [],
    later: [],
    filled: [],
    offline: [],
  },
});

const shown = (model: Model, tab: string) => ({
  tab,
  visited: model.visited.includes(tab)
    ? model.visited
    : [...model.visited, tab],
});

export const updates: UpdatesOf<typeof AccountShape> = {
  CodeChecked: ({ plugin, kept }, { model }) => {
    const others = model.offline.filter((each) => each !== plugin);
    return { model: { offline: kept ? [...others, plugin] : others } };
  },
  TabChosen: ({ tab }, { model }) => ({
    model: shown(model, tab),
    command: keepTab({ account: model.id, tab }),
  }),
  LinkAppChosen: ({ link, plugin }, { model }) => ({
    model: {
      ...shown(model, `${PLUGIN_TAB}${plugin}`),
      linked: [plugin, ...model.linked.filter((each) => each !== plugin)],
    },
    command: handLink({ account: model.id, link, plugin }),
  }),
  TabFilled: ({ tab, fills }, { model }) => {
    const others = model.filled.filter((each) => each !== tab);
    return { model: { filled: fills ? [...others, tab] : others } };
  },
  LinkPutOff: ({ link }, { model }) => ({
    model: { later: [...model.later, link] },
  }),
  AccountChosen: ({ id }) => ({ emit: { _tag: 'AccountChosen', id } }),
  GoogleChosen: () => ({ emit: { _tag: 'GoogleChosen' } }),
  SignOutChosen: () => ({ emit: { _tag: 'SignOutChosen' } }),
  SignOutAllChosen: () => ({ emit: { _tag: 'SignOutAllChosen' } }),
};
