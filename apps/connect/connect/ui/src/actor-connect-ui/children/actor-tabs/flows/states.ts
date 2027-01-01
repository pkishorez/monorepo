import { Act, Flow, Locator } from '@kestack/kabuki/fake';
import type { ComponentState } from '@kestack/kabuki/fake/types';
import { codingAgents, voice } from '../../../../fakes/index.ts';
import { dinner, overloadedInbox, summer, sunday, train } from './asks.ts';
import type { Lasting } from './asks.ts';
import { noChats, noMicrophone } from './openings.ts';
import {
  button,
  CANT_TYPE,
  chats,
  facts,
  finishing,
  kept,
  onMacbook,
  press,
  rewriting,
  unwritten,
  whileWriting,
  words,
} from './places.ts';
import type { BarState } from './places.ts';
import {
  asks,
  saysMeanwhile,
  startsReading,
  stops,
  stopsUnread,
  waitsFor,
} from './talking.ts';
import { talks, wordsFail } from './voice.ts';

const { label, role } = Locator;

const FIELD = 'Ask the Assistant';

const WRITING = 'Writing it down…';

const short = 'Plan my week';

const long =
  'Plan my week around three walks by the sea, keep Sunday free for lunch with my parents, and leave me an hour every morning to read before anything else begins. Put the long walk on the driest day.';

const said = dinner.prompt;

const types = chats.step('Types a few words', {
  do: [Act.type(label(FIELD), short)],
  to: words.forNew,
  see: [kept(FIELD, short), button('Start a chat')],
  unless: CANT_TYPE,
  gives: [facts.words],
});

const typesMore = words.forNew.step('Types on, past two lines', {
  do: [Act.type(label(FIELD), long)],
  see: [kept(FIELD, long)],
});

const talksLate = chats.step('Talks, and accepts before the words are there', {
  do: [
    voice.do.SayNext({ text: said }),
    voice.do.WriteLate(),
    press('Talk'),
    press('Accept'),
    waitsFor(WRITING),
  ],
  to: finishing.forNew,
  see: [button('Throw away')],
  unless: [facts.noMicrophone, facts.words],
  gives: [facts.words],
});

const wordsCome = finishing.forNew.step('The words are there', {
  do: [Act.waitFor(kept(FIELD, said))],
  to: words.forNew,
  see: [button('Talk'), button('Start a chat')],
});

const writesAgain = unwritten.forNew.step('Has them written down again', {
  do: [voice.do.MendWriting(), press('Try again'), waitsFor(WRITING)],
  to: rewriting.forNew,
  see: [button('Throw away')],
});

const sendsEarly = chats.step('Talks, and sends before the words are there', {
  do: [
    voice.do.SayNext({ text: said }),
    voice.do.WriteLate(),
    press('Talk'),
    press('Start a chat'),
    waitsFor('Sending…'),
  ],
  to: finishing.forNew,
  see: [button('Throw away')],
  unless: [facts.noMicrophone, ...CANT_TYPE],
  gives: [facts.words],
});

const barStates = {
  empty: Flow.state('Empty', noChats),
  words: Flow.state('Typing', types),
  long: Flow.state('Long text', typesMore),
  talking: Flow.state('Talking', noChats, talks(said)),
  finishing: Flow.state('Writing it down', noChats, talksLate),
  kept: Flow.state('Words kept', wordsCome),
  unwritten: Flow.state('Couldn’t write it', noChats, talks(said), wordsFail),
  rewriting: Flow.state('Writing it again', writesAgain),
  sending: Flow.state('Sending', noChats, sendsEarly),
  'no-microphone': Flow.state('No microphone', noMicrophone),
} satisfies Record<BarState, ComponentState> & Record<string, ComponentState>;

export const bar = Flow.states('The bar', {
  of: [role('form', { name: 'New chat' })],
  states: barStates,
});

const thinks = (ask: Lasting) =>
  chats.step(`Asks “${ask.prompt}”, and it thinks`, {
    do: [
      onMacbook(codingAgents.do.Answer({ parts: ask.answer })),
      Act.type(label(FIELD), ask.prompt),
      press('Start a chat'),
      waitsFor('Thinking…'),
    ],
    to: whileWriting(ask),
    see: [button('Stop the Assistant')],
    unless: [...CANT_TYPE, facts.signedOut],
    gives: [facts.chat(ask), facts.busy(ask)],
  });

const beginsToWrite = (ask: Lasting) =>
  whileWriting(ask).step('It begins to write', {
    do: [waitsFor(ask.begins)],
    see: [button('Stop the Assistant')],
  });

export const reply = Flow.states('The reply', {
  of: [role('log')],
  states: {
    thinking: Flow.state('Thinking', noChats, thinks(summer)),
    writing: Flow.state('Writing', beginsToWrite(summer)),
    stopped: Flow.state('Stopped', stops(summer)),
    'follow-up': Flow.state(
      'With a follow-up',
      noChats,
      startsReading(summer),
      saysMeanwhile(sunday, summer),
    ),
    unread: Flow.state('Stopped before it was read', stopsUnread(summer)),
    done: Flow.state('Done', noChats, asks(dinner)),
    asking: Flow.state('Waiting for your answer', noChats, asks(train)),
    failed: Flow.state('Failed', noChats, asks(overloadedInbox)),
  },
});

export const stop = Flow.states('Stop', {
  of: [button('Stop the Assistant')],
  states: { working: Flow.state('While it works', noChats, thinks(summer)) },
});
