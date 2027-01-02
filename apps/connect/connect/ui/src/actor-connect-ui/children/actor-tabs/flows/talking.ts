import { Act, Locator } from '@kestack/kabuki/fake';
import { accounts } from '../../../../fakes/index.ts';
import type { Ask, Endless, Lasting, Offer, Question } from './asks.ts';
import {
  AWAY,
  button,
  CANT_TYPE,
  chats,
  facts,
  goesBack,
  inChat,
  onMacbook,
  press,
  whileWriting,
} from './places.ts';
import type { Chat } from './places.ts';

const { label, text } = Locator;

export type Sees = ReadonlyArray<Locator | ReturnType<Locator['absent']>>;

const SIGNED_IN = [facts.signedOut];

const isQuestion = (ask: Ask): ask is Question => 'replies' in ask;

const sends = ({ prompt, answer }: Ask, field: string, send: string) => [
  ...(answer.length === 0
    ? []
    : [onMacbook(accounts.do.Answer({ parts: answer }))]),
  Act.type(label(field), prompt),
  press(send),
];

export const writes = (words: string) =>
  Act.type(label('Ask the Assistant'), words);

export const asksIn = (ask: Ask) => sends(ask, 'Reply', 'Send reply');

export const waitsFor = (ends: string) => Act.waitFor(text(ends));

const isDone = (ends: string) => [
  text(ends),
  button('Stop the Assistant').absent(),
];

export const isRead = (ask: Ask) =>
  isQuestion(ask)
    ? [button('Answer').disabled(), button('Skip')]
    : isDone(ask.ends);

const asked = (ask: Ask, chat: Chat) =>
  isQuestion(ask) ? [facts.question(chat)] : [];

export const asks = (ask: Ask) =>
  chats.step(`Asks “${ask.prompt}”`, {
    about: ask.about,
    do: [
      ...sends(ask, 'Ask the Assistant', 'Start a chat'),
      waitsFor(ask.ends),
    ],
    to: inChat(ask),
    see: isRead(ask),
    needs: ask.needs ?? [],
    unless: [...CANT_TYPE, ...(ask.unless ?? SIGNED_IN)],
    gives: [facts.chat(ask), ...asked(ask, ask)],
  });

export const asksAndIsAsked = (
  offer: Offer,
  { see }: { readonly see: Sees },
) => {
  const { do: asking, to, needs, unless, gives } = asks(offer);
  return chats.step(`Asks “${offer.prompt}”`, {
    about: offer.about,
    do: asking,
    to,
    see,
    needs,
    unless,
    gives: [...gives, facts.offer(offer)],
  });
};

export const decides = (
  offer: Offer,
  name: string,
  {
    do: deciding,
    reply,
    see,
    gives = [],
  }: {
    readonly do: ReadonlyArray<Act>;
    readonly reply: keyof Offer['replies'];
    readonly see: Sees;
    readonly gives?: ReadonlyArray<string>;
  },
) =>
  inChat(offer).step(name, {
    do: [...deciding, waitsFor(offer.replies[reply])],
    see: [text(offer.ends).absent(), ...see],
    needs: [facts.offer(offer)],
    unless: AWAY,
    gives,
    ends: [facts.offer(offer)],
  });

export const startsReading = (ask: Lasting) =>
  chats.step(`Asks “${ask.prompt}”, and starts to read`, {
    about: ask.about,
    do: [
      ...sends(ask, 'Ask the Assistant', 'Start a chat'),
      waitsFor(ask.begins),
    ],
    to: whileWriting(ask),
    see: [button('Stop the Assistant')],
    needs: ask.needs ?? [],
    unless: [...CANT_TYPE, ...(ask.unless ?? SIGNED_IN)],
    gives: [facts.chat(ask), facts.busy(ask)],
  });

export const leavesItWriting = (chat: Chat) =>
  whileWriting(chat).step('Goes back to the chats, while it goes on', {
    do: [goesBack],
    to: chats,
    see: [text(chat.prompt)],
  });

export const readsOn = (ask: Ask) =>
  inChat(ask).step('Reads the rest', {
    do: [waitsFor(ask.ends)],
    see: isRead(ask),
    unless: AWAY,
    gives: asked(ask, ask),
    ends: [facts.busy(ask)],
  });

export const says = (ask: Ask, { to: chat }: { readonly to: Chat }) =>
  inChat(chat).step(`Says “${ask.prompt}”`, {
    about: ask.about,
    do: [...asksIn(ask), waitsFor(ask.ends)],
    see: [...isRead(ask), button('Go to the latest message').absent()],
    needs: ask.needs ?? [],
    unless: [
      ...AWAY,
      facts.recording(chat),
      facts.busy(chat),
      facts.question(chat),
      facts.noModel(chat),
      ...(ask.unless ?? SIGNED_IN),
    ],
    gives: [facts.said(ask, chat), ...asked(ask, chat)],
  });

export const saysMeanwhile = (more: Chat, chat: Endless) =>
  whileWriting(chat).step(`Says “${more.prompt}” while it writes`, {
    about: 'Claude reads it at its next step, and goes on',
    do: [
      Act.type(label('Reply'), more.prompt),
      press('Send reply'),
      waitsFor(chat.goesOn),
    ],
    see: [text(more.prompt), button('Stop the Assistant')],
    needs: [facts.busy(chat)],
    unless: [...AWAY, facts.recording(chat)],
    gives: [facts.said(more, chat)],
  });

export const picks = <Choice extends string>(
  question: Question<Choice>,
  choice: NoInfer<Choice>,
) =>
  inChat(question).step(`Picks “${choice}”`, {
    do: [
      Act.click(text(choice)),
      press('Answer'),
      waitsFor(question.replies[choice]),
    ],
    see: [text(choice), ...isDone(question.replies[choice])],
    unless: AWAY,
    ends: [facts.question(question)],
  });

export const answersInWords = <Choice extends string>(
  question: Question<Choice>,
  words: NoInfer<Choice>,
) =>
  inChat(question).step(`Answers “${words}”`, {
    do: [
      Act.type(label('Something else'), words),
      press('Answer'),
      waitsFor(question.replies[words]),
    ],
    see: [text(words), ...isDone(question.replies[words])],
    unless: AWAY,
    ends: [facts.question(question)],
  });

export const copies = (chat: Chat) =>
  inChat(chat).step('Copies the reply', {
    about: 'The button says “Copied” for a moment',
    do: [press('Copy the reply')],
    unless: [facts.busy(chat)],
  });

export const skips = (question: Question) =>
  inChat(question).step('Skips the question', {
    do: [press('Skip'), waitsFor(question.replies.skipped)],
    see: [text('Skipped'), ...isDone(question.replies.skipped)],
    unless: AWAY,
    ends: [facts.question(question)],
  });

export const stops = (chat: Chat) =>
  whileWriting(chat).step('Stops the answer', {
    do: [press('Stop the Assistant')],
    to: inChat(chat),
    see: isDone('You stopped Claude'),
    unless: AWAY,
    ends: [facts.busy(chat)],
  });

export const stopsUnread = (chat: Chat) =>
  whileWriting(chat).step('Stops it before that is read', {
    do: [press('Stop the Assistant')],
    to: inChat(chat),
    see: isDone('Stopped before Claude read this'),
    unless: AWAY,
    ends: [facts.busy(chat)],
  });

export const leaves = (chat: Chat) =>
  inChat(chat).step('Goes back to the chats', {
    do: [goesBack],
    to: chats,
    see: [text(chat.prompt)],
  });

export const opens = (
  chat: Chat,
  { sees = chat.prompt }: { readonly sees?: string } = {},
) =>
  chats.step(`Opens “${chat.prompt}”`, {
    do: [Act.click(text(chat.prompt))],
    to: inChat(chat),
    see: [text(sees)],
    needs: [facts.chat(chat)],
  });

export const seesWaiting = (question: Question) =>
  chats.step(`Sees “${question.prompt}” wait for an answer`, {
    do: [Act.waitFor(text('Waiting for your answer'))],
    unless: AWAY,
    gives: [facts.question(question)],
    ends: [facts.busy(question)],
  });
