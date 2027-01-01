import { Act, Flow, Locator } from '@kestack/kabuki/fake';
import type { InstanceOf } from '@kestack/kabuki/types';
import { address, macbook } from '../../../../../../fakes/index.ts';
import { Assistant } from '../index.ts';
import type { AssistantShape } from '../shape.ts';
import { chatsSeen } from '../shared/index.ts';

const { role } = Locator;

export const button = (name: string) => role('button', { name });

export const press = (name: string) => Act.click(button(name));

export const onMacbook = (control: Parameters<typeof Act.on>[1]) =>
  Act.on(macbook.machine, control);

export const CLAUDE = { home: '/Users/ada/.claude' };

export const goesBack = address.do.PressBack();

export interface Chat {
  readonly prompt: string;
}

export const chats = Flow.place(
  Assistant,
  'the chats',
  ({ props }) => props.chatId === null && !props.isUses,
);

const shown = (self: InstanceOf<typeof AssistantShape>, { prompt }: Chat) =>
  self.props.isUses
    ? undefined
    : chatsSeen(self).find(
        (one) => one.chatId === self.props.chatId && one.title === prompt,
      );

export const inChat = (chat: Chat) =>
  Flow.place(
    Assistant,
    `the chat “${chat.prompt}”`,
    (self) => shown(self, chat) !== undefined,
  );

export const whileWriting = (chat: Chat) =>
  Flow.place(
    Assistant,
    `the chat “${chat.prompt}”, while its answer is written`,
    (self) => shown(self, chat)?.status === 'Working',
  );

export const onCard = ({ prompt }: Chat) =>
  Flow.place(Assistant, `the open card of “${prompt}”`, inChat({ prompt }).is);

export const facts = {
  todos: 'Todos on the Computer',
  pulse: 'Pulse on the Computer',
  signedOut: 'a Claude that is signed out',
  codex: 'Codex for new chats',
  antigravity: 'Antigravity for new chats',
  noLine: 'no line to the Computer',
  noPower: 'a Computer that is off',
  chat: ({ prompt }: Chat) => `the chat “${prompt}”`,
  busy: ({ prompt }: Chat) => `an answer under way in “${prompt}”`,
  question: ({ prompt }: Chat) => `a question in “${prompt}”`,
  offer: ({ prompt }: Chat) => `something to say yes or no to in “${prompt}”`,
  noModel: ({ prompt }: Chat) => `no model for “${prompt}”`,
  said: (what: Chat, { prompt }: Chat) => `“${what.prompt}” in “${prompt}”`,
};

export const AWAY = [facts.noLine, facts.noPower];
