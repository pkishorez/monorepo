import { Act, Flow, Locator } from '@kestack/kabuki/fake';
import { address, macbook } from '../../../../../../fakes/index.ts';
import { Assistant } from '../index.ts';
import { chatsSeen } from '../shared/index.ts';

const { role } = Locator;

export const button = (name: string) => role('button', { name });

export const press = (name: string) => Act.click(button(name));

export const onMacbook = (control: Parameters<typeof Act.on>[1]) =>
  Act.on(macbook.machine, control);

export const goesBack = address.do.PressBack();

export const chats = Flow.place(
  Assistant,
  'the chats',
  ({ props }) => props.chatId === null && !props.isUses,
);

export const chat = (title: string) =>
  Flow.place(
    Assistant,
    `the chat “${title}”` as const,
    (self) =>
      !self.props.isUses &&
      chatsSeen(self).some(
        (one) => one.chatId === self.props.chatId && one.title === title,
      ),
  );

export const AWAY = {
  line: 'no line to the Computer',
  power: 'a Computer that is off',
};

export const isHere = Object.values(AWAY);

export const facts = {
  todos: 'Todos on the Computer',
  chat: (title: string) => `the chat “${title}”`,
  answer: (title: string) => `an answer in “${title}”`,
  question: (title: string) => `a question in “${title}”`,
};
