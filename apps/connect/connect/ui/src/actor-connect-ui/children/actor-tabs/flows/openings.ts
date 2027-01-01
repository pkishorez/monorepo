import { Flow, Locator } from '@kestack/kabuki/fake';
import {
  address,
  assistantData,
  macbook,
} from '../../../../../../fakes/index.ts';
import { chats, facts, onMacbook } from './places.ts';

const { text } = Locator;

const link = address.do.OpenLink({ address: '/assistant' });

export const noChats = Flow.opens('Opens the Assistant, with no chats yet', {
  at: chats,
  do: [link],
  see: [text('What can I do for you?')],
});

export const lisbon = {
  prompt: 'Plan a trip to Lisbon',
  ends: 'Step 200 is done.',
};

export const manyChats = Flow.opens('Opens the Assistant, with 100 old chats', {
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
