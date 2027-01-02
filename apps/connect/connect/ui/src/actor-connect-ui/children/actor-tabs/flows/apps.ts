import { Act, Locator } from '@kestack/kabuki/fake';
import type { Ask } from './asks.ts';
import {
  AWAY,
  button,
  chats,
  facts,
  goesBack,
  inChat,
  onMacbook,
  press,
} from './places.ts';
import type { Chat } from './places.ts';
import { AUTOMATIC, newChatUses } from './settings.ts';
import { accounts } from '../../../../fakes/index.ts';
import { waitsFor } from './talking.ts';

const { label, role } = Locator;

const OFF = 'Todos off for the new chat';

const isOff = ({ prompt }: Chat) => `Todos off in “${prompt}”`;

const switchesTodos = Act.click(role('switch', { name: 'Todos' }));

export const switchesTodosOff = chats.step('Switches Todos off', {
  about: 'It is at the bottom of the models, and only for this chat',
  do: [
    press(newChatUses(AUTOMATIC)),
    press('Apps, All'),
    switchesTodos,
    press('Back to the model'),
    Act.waitFor(button('Apps, None')),
    press('Done'),
  ],
  see: [button(newChatUses(AUTOMATIC))],
  needs: [facts.todos],
  unless: [...AWAY, OFF],
  gives: [OFF],
});

const says = ({ prompt, answer }: Ask, field: string, send: string) => [
  onMacbook(accounts.do.Answer({ parts: answer })),
  Act.type(label(field), prompt),
  press(send),
];

export const asksWithoutTodos = (ask: Ask) =>
  chats.step(`Asks “${ask.prompt}”, and Todos is not used`, {
    do: [...says(ask, 'Ask the Assistant', 'Start a chat'), waitsFor(ask.ends)],
    to: inChat(ask),
    see: [role('checkbox', { name: 'Buy milk' }).absent()],
    needs: [facts.todos, OFF],
    unless: AWAY,
    ends: [OFF],
    gives: [facts.chat(ask), isOff(ask)],
  });

export const switchesTodosOn = (chat: Chat) =>
  inChat(chat).step('Switches Todos on again', {
    about: 'An App can be switched at any time, and Back leads up',
    do: [
      press(`This chat uses: ${AUTOMATIC}`),
      press('Apps, None'),
      switchesTodos,
      goesBack,
      Act.waitFor(button('Apps, All')),
      goesBack,
    ],
    see: [button(`This chat uses: ${AUTOMATIC}`)],
    needs: [isOff(chat)],
    unless: AWAY,
    ends: [isOff(chat)],
  });
