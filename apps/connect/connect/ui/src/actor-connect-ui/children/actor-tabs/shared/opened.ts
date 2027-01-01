import { Schema } from 'effect';
import type { Computer } from '../../../../replica/index.ts';
import {
  appsSeen,
  computersSeen,
  hasComputers,
} from '../../../shared/index.ts';
import type { Known } from '../../../shared/index.ts';
import { yourApps } from './known.ts';
import type { Place } from './place.ts';

export const OpenedChat = Schema.Struct({
  computerId: Schema.String,
  chatId: Schema.String,
});

export const Sending = Schema.Struct({
  chatId: Schema.String.annotate({ examples: ['a-chat'] }),
  promptId: Schema.String.annotate({ examples: ['first'] }),
  form: Schema.Literals(['Voice', 'Typing']),
});

export type Sending = typeof Sending.Type;

type Opened = Known & {
  readonly model: { readonly opened: ReadonlyArray<string> };
};

export const openedApps = (tabs: Opened) => {
  const apps = yourApps(tabs);
  return tabs.model.opened.flatMap((id) => apps.filter((app) => app.id === id));
};

export const goneApps = (tabs: Opened) => {
  if (appsSeen(tabs) === null || !hasComputers(tabs)) return [];
  const apps = yourApps(tabs);
  return tabs.model.opened.filter((id) => !apps.some((app) => app.id === id));
};

export const shownApp = ({ at }: { readonly at: Place }) =>
  at._tag === 'OpenApp' ? at.app : null;

export const shownThing = (
  { at }: { readonly at: Place },
  { id }: { readonly id: string },
) => (at._tag === 'OpenApp' && at.app === id ? at.thing : null);

export const placeInstead = (
  tabs: Known & { readonly model: { readonly at: Place } },
): Place | null => {
  const { at } = tabs.model;
  if (!('computerId' in at) || at.computerId === null || !hasComputers(tabs))
    return null;
  const { computerId } = at;
  const computers = computersSeen(tabs);
  if (!computers.some((one) => one.computerId === computerId))
    return at._tag === 'Assistant'
      ? {
          _tag: 'Assistant',
          computerId: null,
          chatId: null,
          drawer: null,
        }
      : { _tag: 'Computers' };
  return at._tag === 'Computer' && computers.length === 1
    ? { _tag: 'Computers' }
    : null;
};

export const placeSettled = (known: Known, at: Place) =>
  placeInstead({ ...known, model: { at } }) ?? at;

type Chats = ReadonlyArray<typeof OpenedChat.Type>;

export const withOpenedChat = (chats: Chats, to: Place): Chats => {
  if (to._tag !== 'Assistant') return chats;
  const { computerId, chatId } = to;
  return computerId === null ||
    chatId === null ||
    chats.some((one) => one.chatId === chatId)
    ? chats
    : [...chats, { computerId, chatId }];
};

interface ComposerPlace {
  readonly key: string;
  readonly computer: Computer;
  readonly chatId: string | null;
}

export const NEW_CHAT = 'new';

export const composerPlaces = (
  tabs: Known & { readonly model: { readonly chats: Chats } },
  shown: Computer | null,
): ReadonlyArray<ComposerPlace> => {
  const computers = computersSeen(tabs);
  return [
    ...(shown === null
      ? []
      : [{ key: NEW_CHAT, computer: shown, chatId: null }]),
    ...tabs.model.chats.flatMap(({ computerId, chatId }) => {
      const computer = computers.find((one) => one.computerId === computerId);
      return computer === undefined ? [] : [{ key: chatId, computer, chatId }];
    }),
  ];
};
