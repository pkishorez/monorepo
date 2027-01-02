import { Act, Locator } from '@kestack/kabuki/fake';
import { accounts, voice } from '../../../../fakes/index.ts';
import type { Ask, Lasting } from './asks.ts';
import {
  AWAY,
  button,
  chats,
  facts,
  goesBack,
  inChat,
  kept,
  onMacbook,
  press,
  starting,
  talking,
  unwritten,
  whileWriting,
  words as written,
} from './places.ts';
import type { Chat } from './places.ts';
import { isRead, waitsFor, writes } from './talking.ts';

const { label, role, text } = Locator;

const MORE = 'two parts that are not sent';

const REFUSED = 'The microphone is not allowed.';

const CANT_WRITE = 'The words could not be written down.';

const CUT_OFF = 'Something else took the microphone. What you said is kept.';

const STUCK = 'The recorder did not answer.';

const NOT_STARTED = 'The microphone did not start.';

export const listens = waitsFor('Listening…');

const WHILE_TALKING = [button('Accept'), button('Throw away')];

const says = (words: string) => voice.do.SayNext({ text: words });

const answers = ({ answer }: Ask) =>
  onMacbook(accounts.do.Answer({ parts: answer }));

export const talks = (words: string) =>
  chats.step(`Talks: “${words}”`, {
    about: 'The words show while they are said',
    do: [says(words), press('Talk'), waitsFor(words)],
    to: talking.forNew,
    see: WHILE_TALKING,
    unless: [facts.noMicrophone, facts.words],
    gives: [facts.words],
  });

export const sendsIt = (ask: Ask) =>
  talking.forNew.step(`Sends “${ask.prompt}” while still talking`, {
    about: ask.about,
    do: [answers(ask), press('Start a chat'), waitsFor(ask.ends)],
    to: inChat(ask),
    see: [...isRead(ask), button('Talk in this chat')],
    needs: [facts.words],
    unless: AWAY,
    gives: [facts.chat(ask)],
    ends: [facts.words],
  });

export const sendsAndStartsReading = (ask: Lasting) =>
  talking.forNew.step(`Sends “${ask.prompt}”, and starts to read`, {
    about: ask.about,
    do: [answers(ask), press('Start a chat'), waitsFor(ask.begins)],
    to: whileWriting(ask),
    see: [button('Stop the Assistant'), button('Talk in this chat')],
    needs: [facts.words],
    unless: AWAY,
    gives: [facts.chat(ask), facts.busy(ask)],
    ends: [facts.words],
  });

export const sendsAtOnce = (ask: Ask) =>
  chats.step(`Says “${ask.prompt}”, and sends before the words show`, {
    about: 'It is sent as soon as the words are there',
    do: [
      voice.do.WriteLate(),
      says(ask.prompt),
      answers(ask),
      press('Talk'),
      listens,
      press('Start a chat'),
      waitsFor('Sending…'),
      waitsFor(ask.ends),
    ],
    to: inChat(ask),
    see: [...isRead(ask), button('Talk in this chat')],
    unless: [...AWAY, facts.noMicrophone, facts.words],
    gives: [facts.chat(ask)],
  });

export const sendsAndLeaves = (ask: Ask, chat: Chat) =>
  inChat(chat).step(`Says “${ask.prompt}”, sends it, and leaves at once`, {
    about: 'The words come later, and are sent without you',
    do: [
      voice.do.WriteLate(),
      says(ask.prompt),
      answers(ask),
      press('Talk in this chat'),
      listens,
      press('Send reply'),
      goesBack,
    ],
    to: chats,
    see: [text(chat.prompt)],
    unless: [...AWAY, facts.noMicrophone, facts.recording(chat)],
    gives: [facts.said(ask, chat)],
  });

export const findsItAsked = (ask: Ask, chat: Chat) =>
  chats.step('Sees Claude ask something, and opens it', {
    do: [waitsFor('Waiting for your answer'), Act.click(text(chat.prompt))],
    to: inChat(chat),
    see: [text(ask.prompt), ...isRead(ask)],
    needs: [facts.said(ask, chat)],
    gives: [facts.question(chat)],
  });

export const accepts = talking.forNew.step('Accepts what was said', {
  about: 'Nothing is sent yet',
  do: [press('Accept')],
  to: written.forNew,
  see: [button('Talk'), button('Start a chat')],
  needs: [facts.words],
});

export const saysMore = (
  words: string,
  { whole }: { readonly whole: string },
) =>
  written.forNew.step(`Says more: “${words}”`, {
    do: [says(words), press('Talk'), waitsFor(whole)],
    to: talking.forNew,
    see: WHILE_TALKING,
    unless: [MORE],
    gives: [MORE],
  });

export const sendsWhatIsKept = (ask: Ask) =>
  written.forNew.step(`Sends “${ask.prompt}”`, {
    about: ask.about,
    do: [
      Act.waitFor(kept('Ask the Assistant', ask.prompt)),
      answers(ask),
      press('Start a chat'),
      waitsFor(ask.ends),
    ],
    to: inChat(ask),
    see: [...isRead(ask), button('Talk in this chat')],
    unless: AWAY,
    gives: [facts.chat(ask)],
    ends: [facts.words],
  });

export const fixesWords = (fixed: string) =>
  written.forNew.step(`Makes it “${fixed}”`, {
    about: 'What was said is text like any other',
    do: [Act.type(label('Ask the Assistant'), fixed)],
    see: [kept('Ask the Assistant', fixed), button('Accept').absent()],
    needs: [facts.words],
  });

export const throwsAway = ({ keeps }: { readonly keeps: string }) =>
  talking.forNew.step('Throws away what was just said', {
    about: 'What was there before stays',
    do: [press('Throw away'), Act.waitFor(text('Thrown away'))],
    to: written.forNew,
    see: [kept('Ask the Assistant', keeps)],
    needs: [MORE],
  });

export const undoesIt = ({ sees }: { readonly sees: string }) =>
  written.forNew.step('Takes it back', {
    do: [press('Undo')],
    see: [kept('Ask the Assistant', sees)],
    needs: [MORE],
  });

export const talksMeanwhile = (words: string, chat: Chat) =>
  whileWriting(chat).step(`Talks meanwhile: “${words}”`, {
    about: 'Claude goes on writing',
    do: [says(words), press('Talk in this chat'), waitsFor(words)],
    to: talking.inChat(chat),
    see: [...WHILE_TALKING, button('Send reply')],
    unless: [...AWAY, facts.noMicrophone],
  });

export const sendsMeanwhile = (more: Chat, chat: Ask) =>
  talking.inChat(chat).step(`Sends “${more.prompt}” while it writes`, {
    about: 'Claude reads it at its next step, and goes on to the end',
    do: [press('Send reply'), waitsFor(more.prompt), waitsFor(chat.ends)],
    to: inChat(chat),
    see: isRead(chat),
    needs: [facts.busy(chat)],
    unless: AWAY,
    gives: [facts.said(more, chat)],
    ends: [facts.busy(chat)],
  });

export const mayNotListen = chats.step('Talks, but the microphone is refused', {
  do: [voice.do.RefuseMicrophone(), press('Talk')],
  see: [text(REFUSED), button('Try again'), button('Talk')],
  unless: [facts.noMicrophone, facts.words],
});

export const waitsForMicrophone = (words: string) =>
  chats.step('Presses Talk, and the microphone takes a moment', {
    about: 'It says Listening only once it does',
    do: [voice.do.HoldMicrophone(), says(words), press('Talk')],
    to: starting.forNew,
    see: [
      text('Starting…'),
      text('Listening…').absent(),
      button('Throw away'),
      button('Accept'),
    ],
    unless: [facts.noMicrophone, facts.words],
  });

export const stopsWaiting = starting.forNew.step('Does not wait for it', {
  do: [press('Throw away')],
  to: chats,
  see: [button('Talk'), text('Thrown away').absent()],
});

export const isHeard = (words: string) =>
  starting.forNew.step(`It listens, and hears “${words}”`, {
    do: [voice.do.LetMicrophoneStart(), listens, waitsFor(words)],
    to: talking.forNew,
    see: WHILE_TALKING,
    gives: [facts.words],
  });

export const sendsWhileStarting = (ask: Ask) =>
  chats.step(`Types “${ask.prompt}”, presses Talk, and sends at once`, {
    about: 'What was typed is sent, as nothing was heard yet',
    do: [
      voice.do.HoldMicrophone(),
      answers(ask),
      writes(ask.prompt),
      press('Talk'),
      waitsFor('Starting…'),
      press('Start a chat'),
      waitsFor(ask.ends),
    ],
    to: inChat(ask),
    see: [...isRead(ask), button('Talk in this chat')],
    unless: [...AWAY, facts.noMicrophone, facts.words],
    gives: [facts.chat(ask)],
  });

export const neverStarts = chats.step(
  'Presses Talk, and the microphone never starts',
  {
    do: [
      voice.do.StartStuck(),
      press('Talk'),
      waitsFor('Starting…'),
      waitsFor(NOT_STARTED),
    ],
    see: [button('Try again'), button('Talk'), text('Starting…').absent()],
    unless: [facts.noMicrophone, facts.words],
    gives: [NOT_STARTED],
  },
);

export const talksAfterAll = (words: string) =>
  chats.step(`Tries again, and says “${words}”`, {
    do: [says(words), press('Try again'), waitsFor(words)],
    to: talking.forNew,
    see: [...WHILE_TALKING, text(NOT_STARTED).absent()],
    needs: [NOT_STARTED],
    ends: [NOT_STARTED],
    gives: [facts.words],
  });

export const isCalled = talking.forNew.step('A phone call takes over', {
  do: [voice.do.TakeMicrophoneAway()],
  to: written.forNew,
  see: [text(CUT_OFF), button('Talk')],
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

export const recorderHangs = (words: string) =>
  chats.step(`Says “${words}”, and the recorder does not answer`, {
    about: 'No word showed yet, and the recording is kept',
    do: [
      voice.do.WriteLate(),
      voice.do.StopStuck(),
      says(words),
      press('Talk'),
      listens,
      press('Accept'),
    ],
    to: unwritten.forNew,
    see: [role('alert', {}).hasText(STUCK), button('Throw away')],
    unless: [facts.noMicrophone, facts.words],
    gives: [facts.words],
  });

export const throwsUnwrittenAway = unwritten.forNew.step(
  'Throws the recording away, and takes it back',
  {
    do: [press('Throw away'), Act.waitFor(text('Thrown away')), press('Undo')],
    see: [role('alert', {}).hasText(CANT_WRITE), button('Try again')],
  },
);

export const triesAgain = ({ sees }: { readonly sees: string }) =>
  unwritten.forNew.step('Tries again, and the words are there', {
    do: [
      voice.do.MendWriting(),
      press('Try again'),
      Act.waitFor(kept('Ask the Assistant', sees)),
    ],
    to: written.forNew,
    see: [button('Start a chat')],
  });
