import type { InitOf, InstanceOf, UpdatesOf } from '@kestack/kabuki/types';
import { handLink, keepTab, takeLink } from './commands.ts';
import { chatLink } from '@kestack/connect-plugin-contract/shared';
import {
  attentionKeyOf,
  PLUGIN_TAB,
  sharedOf,
  SETTINGS_TAB,
  unreadOf,
} from './shared/index.ts';
import type { AccountShape } from './shared/index.ts';

type Model = InstanceOf<typeof AccountShape>['model'];

export const init: InitOf<typeof AccountShape> = ({ id }) => ({
  model: {
    id,
    tab: null,
    visited: [],
    linked: [],
    handed: [],
    later: [],
    filled: [],
    attention: [],
    seen: [],
    chats: [],
    computersAsked: 0,
  },
});

const opened = (model: Model, tab: string) => {
  const plugin = tab.startsWith(PLUGIN_TAB)
    ? tab.slice(PLUGIN_TAB.length)
    : null;
  const unread = plugin === null ? [] : unreadOf(model, plugin);
  const newest = unread.toSorted((a, b) => b.at - a.at)[0];
  if (plugin === null || newest === undefined) return shown(model, tab);
  return {
    ...shown(model, tab),
    seen: [...model.seen, ...unread.map(attentionKeyOf)],
    chats: [
      ...model.chats.filter((each) => each.plugin !== plugin),
      { plugin, link: chatLink(newest.computer, newest.chat) },
    ],
  };
};

const shown = (model: Model, tab: string) => ({
  tab,
  visited: [...model.visited.filter((each) => each !== tab), tab],
});

export const updates: UpdatesOf<typeof AccountShape> = {
  AttentionHeard: ({ computer, attention }, { model }) => {
    const all = [
      ...model.attention.filter((each) => each.computer !== computer),
      ...attention,
    ];
    const keys = new Set(all.map(attentionKeyOf));
    return {
      model: {
        attention: all,
        seen: model.seen.filter((key) => keys.has(key)),
      },
    };
  },
  TabChosen: ({ tab }, { model }) => ({
    model: opened(model, tab),
    command: keepTab({ account: model.id, tab }),
  }),
  LinkAppChosen: ({ link, plugin }, account) => {
    const { model } = account;
    const found = sharedOf(account).find(({ id }) => id === link);
    return found === undefined
      ? {}
      : {
          model: {
            ...shown(model, `${PLUGIN_TAB}${plugin}`),
            linked: [plugin, ...model.linked.filter((each) => each !== plugin)],
            handed: [...model.handed, { link: found, plugin }],
          },
          command: handLink({ account: model.id, plugin }),
        };
  },
  LinkTaken: ({ link }, { model }) => ({
    model: {
      handed: model.handed.filter((each) => each.link.id !== link),
    },
    command: takeLink({ link }),
  }),
  ComputerSettingsAsked: (_, { model }) => ({
    model: {
      ...shown(model, SETTINGS_TAB),
      computersAsked: model.computersAsked + 1,
    },
    command: keepTab({ account: model.id, tab: SETTINGS_TAB }),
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
