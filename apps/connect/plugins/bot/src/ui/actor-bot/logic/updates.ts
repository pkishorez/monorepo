import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { drop } from './commands.ts';
import { instanceOf, type BotShape } from './shared/index.ts';

export const init: InitOf<typeof BotShape> = () => ({
  model: {
    instances: [],
    savedAt: null,
    heard: false,
    online: true,
    drawer: false,
    starting: null,
    dropped: [],
  },
  state: { _tag: 'Idle' },
});

export const updates: UpdatesOf<typeof BotShape> = {
  InstancesHeard: ({ instances, savedAt, live }) => ({
    model: { instances, savedAt, heard: true },
    ...(live ? { command: drop({ live: instances }) } : {}),
  }),
  ConnectionChanged: ({ online }) => ({ model: { online } }),
  Dropped: ({ keys }) => ({ model: { dropped: keys } }),
  DrawerChanged: ({ open }) => ({ model: { drawer: open } }),
  ChatOpened: ({ key, chat }, data) =>
    instanceOf(data, key) === null
      ? {}
      : {
          model: { drawer: false },
          state: { _tag: 'Chatting', key, chat },
        },
  NewChatOpened: ({ id }) => ({ model: { starting: id, drawer: false } }),
  NewChatClosed: () => ({ model: { starting: null } }),
  Started: ({ key, chat }) => ({
    model: { starting: null, drawer: false },
    state: { _tag: 'Chatting', key, chat },
  }),
  ChatGone: () => ({ state: { _tag: 'Idle' } }),
  UpAsked: () => ({ emit: { _tag: 'Upped' } }),
  SettingsAsked: () => ({ emit: { _tag: 'SettingsOpened' } }),
};
