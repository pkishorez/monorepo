import { Flow, Locator } from '@kestack/kabuki/fake';
import {
  address,
  assistantData,
  macbook,
  voice,
} from '../../../../fakes/index.ts';
import { button, chats, facts, onMacbook } from './places.ts';

const { label, text } = Locator;

const link = address.do.OpenLink({ address: '/assistant' });

export const noChats = Flow.opens('Opens the Assistant, with no chats yet', {
  starts: 'Ada signed in, no chats',
  at: chats,
  do: [link],
  see: [text('What can I do for you?'), button('Talk')],
});

export const lisbon = {
  prompt: 'Plan a trip to Lisbon',
  ends: 'Step 200 is done.',
  before: ['Step 198 is done.', 'Step 197 is done.'],
};

export const manyChats = Flow.opens('Opens the Assistant, with 100 old chats', {
  starts: 'Ada signed in, 100 old chats',
  at: chats,
  do: [
    link,
    onMacbook(macbook.power.do.TurnOff()),
    onMacbook(assistantData.do.HadChats({ chats: 100, messages: 400 })),
    onMacbook(macbook.power.do.TurnOn()),
  ],
  see: [text(lisbon.prompt)],
  gives: [facts.chat(lisbon)],
});

export const noMicrophone = Flow.opens(
  'Opens the Assistant on a device that has no microphone',
  {
    starts: 'Ada signed in, no microphone',
    at: chats,
    do: [link, voice.do.UnplugMicrophone()],
    see: [button('Talk').absent(), label('Ask the Assistant')],
    gives: [facts.noMicrophone],
  },
);
