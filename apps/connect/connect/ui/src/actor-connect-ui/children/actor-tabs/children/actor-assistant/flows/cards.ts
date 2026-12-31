import { Act, Locator } from '@kestack/kabuki/fake';
import type { Ask } from './asks.ts';
import { button, chat, facts, isHere, press } from './places.ts';

const { role, text } = Locator;

const milk = role('checkbox', { name: 'Buy milk' });

const TICKED = 'milk that is bought';

export const ticksMilk = ({ prompt }: Ask) =>
  chat(prompt).step('Ticks “Buy milk” in the card', {
    do: [Act.click(milk)],
    see: [text('Done')],
    needs: [facts.todos],
    unless: isHere,
    gives: [TICKED],
  });

export const opensFolded = ({ prompt }: Ask) =>
  chat(prompt).step('Opens the card that folded away', {
    do: [press('Todos · 2 shown')],
    see: [role('dialog', { name: 'Todos' }), milk],
    needs: [facts.todos],
    unless: isHere,
  });

export const showsAll = ({ prompt }: Ask) =>
  chat(prompt).step('Opens the whole card, as only a part fits', {
    do: [press('Show all 10')],
    see: [role('dialog', { name: 'Todos' }), button('Close')],
    needs: [facts.todos],
    unless: isHere,
  });
