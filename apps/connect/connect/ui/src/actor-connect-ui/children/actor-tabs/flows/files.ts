import { Act, Locator } from '@kestack/kabuki/fake';
import type { Ask } from './asks.ts';
import { AWAY, button, chats, facts, inChat, press } from './places.ts';
import type { Chat } from './places.ts';
import { asks } from './talking.ts';

const { role, text } = Locator;

const picture = role('dialog', { name: 'Gallery' });

export const opensPicture = (chat: Chat, { name }: { readonly name: string }) =>
  inChat(chat).step(`Opens “${name}”`, {
    do: [Act.click(button(name)), Act.waitFor(picture)],
    see: [button('Close')],
    unless: [facts.busy(chat), isLarge(name)],
    gives: [isLarge(name)],
  });

const isLarge = (name: string) => `“${name}” in full`;

export const closesPicture = (
  chat: Chat,
  { name }: { readonly name: string },
) =>
  inChat(chat).step(`Closes “${name}”`, {
    do: [press('Close'), Act.waitFor(picture.absent())],
    see: [button(name)],
    needs: [isLarge(name)],
    ends: [isLarge(name)],
  });

export const asksForFiles = (ask: Ask) => {
  const { do: asking, to, needs, unless, gives, see } = asks(ask);
  return chats.step(`Asks “${ask.prompt}”`, {
    about: ask.about,
    do: [
      ...asking,
      Act.waitFor(button('The garden in May')),
      Act.waitFor(text('No longer there')),
    ],
    to,
    see: [...see, role('link', { name: 'your notes' })],
    needs,
    unless: [...unless, ...AWAY],
    gives,
  });
};
