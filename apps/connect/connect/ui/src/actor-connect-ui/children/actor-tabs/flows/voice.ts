import { Act, Locator } from '@kestack/kabuki/fake';
import { codingAgents, voice } from '../../../../fakes/index.ts';
import type { Ask, Lasting } from './asks.ts';
import {
  AWAY,
  button,
  chats,
  facts,
  held,
  inChat,
  onMacbook,
  press,
  talking,
  unwritten,
  whileWriting,
} from './places.ts';
import type { Chat } from './places.ts';
import { isRead, waitsFor } from './talking.ts';

const { label, role, text } = Locator;

const SAID = 'words that are not sent';

const MORE = 'two parts that are not sent';

const REFUSED = 'The microphone is not allowed.';

const CANT_WRITE = 'The words could not be written down.';

const CUT_OFF = 'Something else took the microphone. What you said is kept.';

const WHILE_TALKING = [button('Accept'), button('Throw away')];

const says = (words: string) => voice.do.SayNext({ text: words });

const answers = ({ answer }: Ask) =>
  onMacbook(codingAgents.do.Answer({ parts: answer }));

export const talks = (words: string) =>
  chats.step(`Talks: “${words}”`, {
    about: 'The words show while they are said',
    do: [says(words), press('Talk'), waitsFor(words)],
    to: talking.forNew,
    see: WHILE_TALKING,
    needs: [facts.voice],
    unless: [SAID],
    gives: [SAID],
  });

export const sendsIt = (ask: Ask) =>
  talking.forNew.step(`Sends “${ask.prompt}” while still talking`, {
    about: ask.about,
    do: [answers(ask), press('Start a chat'), waitsFor(ask.ends)],
    to: inChat(ask),
    see: [...isRead(ask), button('Talk in this chat')],
    needs: [SAID],
    unless: AWAY,
    gives: [facts.chat(ask)],
    ends: [SAID],
  });

export const sendsAndStartsReading = (ask: Lasting) =>
  talking.forNew.step(`Sends “${ask.prompt}”, and starts to read`, {
    about: ask.about,
    do: [answers(ask), press('Start a chat'), waitsFor(ask.begins)],
    to: whileWriting(ask),
    see: [button('Stop the Assistant'), button('Talk in this chat')],
    needs: [SAID],
    unless: AWAY,
    gives: [facts.chat(ask), facts.busy(ask)],
    ends: [SAID],
  });

export const accepts = talking.forNew.step('Accepts what was said', {
  about: 'Nothing is sent yet',
  do: [press('Accept')],
  to: held.forNew,
  see: [button('Say more'), button('Start a chat'), button('Keyboard')],
  needs: [SAID],
});

export const saysMore = (
  words: string,
  { whole }: { readonly whole: string },
) =>
  held.forNew.step(`Says more: “${words}”`, {
    do: [says(words), press('Say more'), waitsFor(whole)],
    to: talking.forNew,
    see: WHILE_TALKING,
    unless: [MORE],
    gives: [MORE],
  });

export const sendsWhatIsKept = (ask: Ask) =>
  held.forNew.step(`Sends “${ask.prompt}”`, {
    about: ask.about,
    do: [
      Act.waitFor(text(ask.prompt)),
      answers(ask),
      press('Start a chat'),
      waitsFor(ask.ends),
    ],
    to: inChat(ask),
    see: [...isRead(ask), button('Talk in this chat')],
    unless: AWAY,
    gives: [facts.chat(ask)],
    ends: [SAID],
  });

export const fixesByKeyboard = (words: string) =>
  held.forNew.step(`Makes it “${words}” with the keyboard`, {
    about: 'Going back to the voice form does not start to record',
    do: [
      press('Keyboard'),
      Act.type(label('Ask the Assistant'), words),
      press('Voice'),
    ],
    see: [text(words), button('Say more'), button('Accept').absent()],
  });

export const throwsAway = ({ keeps }: { readonly keeps: string }) =>
  talking.forNew.step('Throws away what was just said', {
    about: 'What was there before stays',
    do: [press('Throw away'), Act.waitFor(text('Thrown away'))],
    to: held.forNew,
    see: [text(keeps)],
    needs: [MORE],
  });

export const undoesIt = ({ sees }: { readonly sees: string }) =>
  held.forNew.step('Takes it back', {
    do: [press('Undo')],
    see: [text(sees)],
    needs: [MORE],
  });

export const talksMeanwhile = (words: string, chat: Chat) =>
  whileWriting(chat).step(`Talks meanwhile: “${words}”`, {
    about: 'It can be sent once the answer is there',
    do: [says(words), press('Talk in this chat'), waitsFor(words)],
    to: talking.inChat(chat),
    see: [...WHILE_TALKING, button('Send reply').disabled()],
    needs: [facts.voice],
    unless: AWAY,
  });

export const sendsOnceRead = (ask: Ask, chat: Ask) =>
  talking.inChat(chat).step(`Sends “${ask.prompt}” once the answer is there`, {
    about: ask.about,
    do: [
      waitsFor(chat.ends),
      answers(ask),
      press('Send reply'),
      waitsFor(ask.ends),
    ],
    to: inChat(chat),
    see: isRead(ask),
    needs: [facts.busy(chat)],
    unless: AWAY,
    gives: [facts.said(ask, chat)],
    ends: [facts.busy(chat)],
  });

export const mayNotListen = chats.step('Talks, but the microphone is refused', {
  do: [voice.do.RefuseMicrophone(), press('Talk')],
  see: [text(`That didn’t work: ${REFUSED}`), button('Talk')],
  needs: [facts.voice],
  unless: [SAID],
});

export const typesInstead = (ask: Ask) =>
  chats.step(`Types “${ask.prompt}” instead`, {
    about: ask.about,
    do: [
      press('Keyboard'),
      Act.type(label('Ask the Assistant'), ask.prompt),
      answers(ask),
      press('Start a chat'),
      waitsFor(ask.ends),
    ],
    to: inChat(ask),
    see: [...isRead(ask), label('Reply')],
    needs: [facts.voice],
    unless: [...AWAY, SAID],
    gives: [facts.chat(ask)],
    ends: [facts.voice],
  });

export const isCalled = talking.forNew.step('A phone call takes over', {
  do: [voice.do.TakeMicrophoneAway()],
  to: held.forNew,
  see: [text(CUT_OFF), button('Say more')],
});

export const wordsFail = talking.forNew.step(
  'Accepts it, but the words can’t be written down',
  {
    about: 'The recording is kept',
    do: [voice.do.BreakWriting(), press('Accept')],
    to: unwritten.forNew,
    see: [role('alert', {}).hasText(CANT_WRITE), button('Throw away')],
  },
);

export const triesAgain = ({ sees }: { readonly sees: string }) =>
  unwritten.forNew.step('Tries again, and the words are there', {
    do: [voice.do.MendWriting(), press('Try again'), waitsFor(sees)],
    to: held.forNew,
    see: [button('Start a chat')],
  });
