import { Act, Locator } from '@kestack/kabuki/fake';
import { dinner, thanks } from './asks.ts';
import { AWAY, facts, inChat, onCard, press } from './places.ts';
import type { Chat } from './places.ts';

const { role, text } = Locator;

const card = role('dialog', { name: 'Todos' });

const milk = role('checkbox', { name: 'Buy milk' });

const foldsAfter = (chat: Chat) => [
  facts.said(dinner, chat),
  facts.said(thanks, chat),
];

export const ticksMilk = (chat: Chat) =>
  inChat(chat).step('Ticks “Buy milk” in the card', {
    do: [Act.click(milk)],
    see: [text('Done')],
    unless: [...AWAY, ...foldsAfter(chat)],
    gives: ['milk that is bought'],
  });

export const opensFolded = (chat: Chat) =>
  inChat(chat).step('Opens the card, which folded away', {
    do: [press('Todos · 2 shown')],
    to: onCard(chat),
    see: [card, milk],
    needs: foldsAfter(chat),
    unless: AWAY,
  });

export const showsAll = (chat: Chat) =>
  inChat(chat).step('Opens the whole card, as only a part fits', {
    do: [press('Show all 10')],
    to: onCard(chat),
    see: [card],
    unless: AWAY,
  });
