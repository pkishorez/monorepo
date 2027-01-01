import { Flow, Locator } from '@kestack/kabuki/fake';
import {
  address,
  assistantData,
  macbook,
  pointer,
  voice,
} from '../../../../fakes/index.ts';
import { button, chats, facts, onMacbook } from './places.ts';

const { label, text } = Locator;

const link = address.do.OpenLink({ address: '/assistant' });

export const noChats = Flow.opens('Opens the Assistant, with no chats yet', {
  starts: 'signed in as Ada, one Computer, no chats',
  at: chats,
  do: [link],
  see: [text('What can I do for you?')],
});

export const lisbon = {
  prompt: 'Plan a trip to Lisbon',
  ends: 'Step 200 is done.',
};

export const manyChats = Flow.opens('Opens the Assistant, with 100 old chats', {
  starts: 'signed in as Ada, one Computer, 100 old chats',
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

const onPhone = [link, pointer.do.UseFinger()];

export const noChatsOnPhone = Flow.opens(
  'Opens the Assistant on a phone, with no chats yet',
  {
    starts: 'signed in as Ada on a phone, one Computer, no chats',
    at: chats,
    do: onPhone,
    see: [button('Talk')],
    gives: [facts.voice],
  },
);

export const noMicrophone = Flow.opens(
  'Opens the Assistant on a phone that has no microphone',
  {
    starts: 'signed in as Ada on a phone with no microphone',
    at: chats,
    do: [...onPhone, voice.do.UnplugMicrophone()],
    see: [button('Talk').absent(), label('Ask the Assistant')],
  },
);
