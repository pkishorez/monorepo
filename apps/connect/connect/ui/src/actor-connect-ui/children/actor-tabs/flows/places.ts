import { Act, Flow, Locator } from '@kestack/kabuki/fake';
import { address, macbook } from '../../../../fakes/index.ts';
import { Assistant } from '../children/actor-assistant/index.ts';
import { Composer, faceNow } from '../children/actor-composer/index.ts';
import type { Face } from '../children/actor-composer/index.ts';
import { chatOrNotStarted } from '../shared/index.ts';
import { Tabs } from '../index.ts';

const { role } = Locator;

export const button = (name: string) => role('button', { name });

export const kept = (field: 'Ask the Assistant' | 'Reply', words: string) =>
  Locator.label(field).hasValue(words);

export const press = (name: string) => Act.click(button(name));

export const onMacbook = (control: Parameters<typeof Act.on>[1]) =>
  Act.on(macbook.machine, control);

export const CLAUDE = { account: 'claude' };

export const goesBack = address.do.PressBack();

export interface Chat {
  readonly prompt: string;
}

export const chats = Flow.place(
  Assistant,
  'the chats',
  ({ props }) => props.chatId === null && !props.inArchive,
);

export const archive = Flow.place(
  Assistant,
  'the archive',
  ({ props }) => props.chatId === null && props.inArchive,
);

const openChat = (
  self: Parameters<typeof chatOrNotStarted>[0] & {
    readonly props: { readonly chatId: string | null };
  },
) =>
  self.props.chatId === null ? null : chatOrNotStarted(self, self.props.chatId);

export const inChat = (chat: Chat) =>
  Flow.place(
    Assistant,
    `the chat “${chat.prompt}”`,
    (self) =>
      openChat(self)?.title === chat.prompt && self.props.agents.length === 0,
  );

export const inAgent = (
  chat: Chat,
  name: string,
  { level }: { readonly level: number },
) =>
  Flow.place(
    Assistant,
    `what “${name}” does in “${chat.prompt}”`,
    (self) =>
      openChat(self)?.title === chat.prompt &&
      self.props.agents.length === level,
  );

export const whileWriting = (chat: Chat) =>
  Flow.place(
    Assistant,
    `the chat “${chat.prompt}”, while its answer is written`,
    (self) =>
      openChat(self)?.title === chat.prompt &&
      openChat(self)?.status === 'Working',
  );

export const onCard = ({ prompt }: Chat) =>
  Flow.place(Assistant, `the open card of “${prompt}”`, inChat({ prompt }).is);

const saying = (what: string, face: Face) => ({
  forNew: Flow.place(
    Composer,
    `a new chat, ${what}`,
    (self) =>
      self.props.isShown &&
      self.props.chatId === null &&
      faceNow(self) === face,
  ),
  inChat: ({ prompt }: Chat) =>
    Flow.place(
      Composer,
      `the chat “${prompt}”, ${what}`,
      (self) =>
        self.props.isShown &&
        openChat(self)?.title === prompt &&
        faceNow(self) === face,
    ),
});

export const starting = saying('while the microphone starts', 'Starting');

export const talking = saying('while you talk', 'Talking');

export const words = saying('with words not sent yet', 'Words');

export const unwritten = saying('with words not written down', 'Unwritten');

export const elsewhere = Flow.place(
  Tabs,
  'somewhere else in Connect',
  ({ model: { at } }) => at._tag !== 'Assistant',
);

export const facts = {
  todos: 'Todos on the Computer',
  pulse: 'Pulse on the Computer',
  signedOut: 'a Claude that is signed out',
  chatGpt: 'ChatGPT for new chats',
  noLine: 'no line to the Computer',
  noMicrophone: 'no microphone',
  words: 'words that are not sent',
  recording: ({ prompt }: Chat) => `a recording in “${prompt}”`,
  noPower: 'a Computer that is off',
  chat: ({ prompt }: Chat) => `the chat “${prompt}”`,
  archived: ({ prompt }: Chat) => `“${prompt}” in the archive`,
  job: ({ prompt }: Chat) => `a job under way in “${prompt}”`,
  busy: ({ prompt }: Chat) => `an answer under way in “${prompt}”`,
  question: ({ prompt }: Chat) => `a question in “${prompt}”`,
  offer: ({ prompt }: Chat) => `something to say yes or no to in “${prompt}”`,
  noModel: ({ prompt }: Chat) => `no model for “${prompt}”`,
  readsUp: ({ prompt }: Chat) => `a view further up in “${prompt}”`,
  said: (what: Chat, { prompt }: Chat) => `“${what.prompt}” in “${prompt}”`,
};

export const AWAY = [facts.noLine, facts.noPower];

export const CANT_TYPE = [...AWAY, facts.words];
