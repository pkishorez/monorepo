import { Act, Locator } from '@kestack/kabuki/fake';
import { macbook, voice } from '../../../../fakes/index.ts';
import {
  button,
  chats,
  elsewhere,
  facts,
  goesBack,
  inChat,
  kept,
  press,
  talking,
  words as written,
} from './places.ts';
import type { Chat } from './places.ts';
import { waitsFor } from './talking.ts';

const { role, text } = Locator;

const NEW_CHAT = 'New chat';

const pill = (title: string) => button(`Recording in ${title}, go back`);

const PILL = 'a recording under way in another place';

export const leavesForComputers = talking.forNew.step(
  'Goes to the Computers, and keeps talking',
  {
    do: [press('Computers')],
    to: elsewhere,
    see: [pill(NEW_CHAT), text(macbook.name)],
    gives: [PILL],
  },
);

export const opensTodos = talking.forNew.step(
  'Opens Todos, and keeps talking',
  {
    do: [press('Todos')],
    to: elsewhere,
    see: [pill(NEW_CHAT)],
    needs: [facts.todos],
    gives: [PILL],
  },
);

export const returnsByPill = elsewhere.step('Goes back by the pill', {
  do: [Act.click(pill(NEW_CHAT))],
  to: talking.forNew,
  see: [button('Accept'), pill(NEW_CHAT).absent()],
  needs: [PILL],
  ends: [PILL],
});

export const closesPill = elsewhere.step('Throws the recording away', {
  do: [press('Throw the recording away')],
  see: [text('Thrown away'), pill(NEW_CHAT).absent()],
  needs: [PILL],
  ends: [PILL],
  gives: ['a recording that was thrown away'],
});

export const undoesAndReturns = ({ sees }: { readonly sees: string }) =>
  elsewhere.step('Takes it back, and returns to the Assistant', {
    do: [press('Undo'), press('Assistant')],
    to: written.forNew,
    see: [kept('Ask the Assistant', sees), button('Start a chat')],
    needs: ['a recording that was thrown away'],
    ends: ['a recording that was thrown away'],
  });

export const talksIn = (chat: Chat, words: string) =>
  inChat(chat).step(`Talks in this chat: “${words}”`, {
    do: [
      voice.do.SayNext({ text: words }),
      press('Talk in this chat'),
      waitsFor(words),
    ],
    to: talking.inChat(chat),
    see: [button('Accept')],
    unless: [facts.noMicrophone],
    gives: [facts.recording(chat)],
  });

export const leavesTalking = (chat: Chat) =>
  talking.inChat(chat).step('Goes back to the chats, and keeps talking', {
    do: [goesBack],
    to: chats,
    see: [pill(chat.prompt), text('Listening…')],
    needs: [facts.recording(chat)],
  });

export const talksInNewOne = (
  words: string,
  { before }: { readonly before: Chat },
) =>
  chats.step(`Talks in a new chat: “${words}”`, {
    about: `The microphone moves here, and the words of “${before.prompt}” wait there`,
    do: [voice.do.SayNext({ text: words }), press('Talk'), waitsFor(words)],
    to: talking.forNew,
    see: [text(`Kept in ${before.prompt}`), pill(before.prompt).absent()],
    needs: [facts.recording(before)],
    ends: [facts.recording(before)],
    gives: [`words kept in “${before.prompt}”`, facts.words],
  });

export const archivesWhileTalking = (chat: Chat) =>
  talking.inChat(chat).step('Archives the chat while talking in it', {
    about: 'That ends the recording, and keeps its words',
    do: [
      press('More for this chat'),
      Act.click(role('menuitem', { name: 'Archive' })),
      Act.waitFor(button('Undo')),
    ],
    to: chats,
    see: [pill(chat.prompt).absent(), text('Listening…').absent()],
    needs: [facts.recording(chat)],
    ends: [facts.recording(chat), facts.chat(chat)],
    gives: [`“${chat.prompt}”, archived`],
  });

export const bringsBack = (chat: Chat) =>
  chats.step(`Brings “${chat.prompt}” back`, {
    do: [press('Undo'), Act.waitFor(text(chat.prompt))],
    needs: [`“${chat.prompt}”, archived`],
    ends: [`“${chat.prompt}”, archived`],
    gives: [facts.chat(chat), `words kept in “${chat.prompt}”`],
  });

export const findsKept = (chat: Chat, words: string) =>
  chats.step(`Opens “${chat.prompt}”, where the words waited`, {
    do: [Act.click(text(chat.prompt))],
    to: written.inChat(chat),
    see: [kept('Reply', words), button('Send reply')],
    needs: [`words kept in “${chat.prompt}”`],
  });
