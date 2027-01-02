import { Act, Locator } from '@kestack/kabuki/fake';
import type { Lasting } from './asks.ts';
import { AWAY, button, chats, facts, inChat, press } from './places.ts';
import type { Chat } from './places.ts';
import { asksIn, isRead, waitsFor } from './talking.ts';

const { role, text } = Locator;

const toLatest = button('Go to the latest message');

const toNew = button('Go to the new reply');

const scrolls = ({ prompt }: Chat, screens: number) =>
  Act.scroll(role('log', { name: prompt }), screens);

export const isAtEnd = [toLatest.absent(), toNew.absent()];

export const scrollsUp = (chat: Chat) =>
  inChat(chat).step('Scrolls up, to read what was said', {
    do: [scrolls(chat, -1.5), Act.waitFor(toLatest), scrolls(chat, -2)],
    see: [toLatest],
    unless: [facts.busy(chat), facts.readsUp(chat)],
    gives: [facts.readsUp(chat)],
  });

export const scrollsToEnd = (chat: Chat, { sees }: { readonly sees: string }) =>
  inChat(chat).step('Scrolls down to the end', {
    about: 'The button goes as the end is there',
    do: [scrolls(chat, 2), scrolls(chat, 2)],
    see: [text(sees), ...isAtEnd],
    needs: [facts.readsUp(chat)],
    unless: [facts.busy(chat)],
    ends: [facts.readsUp(chat)],
  });

export const goesToLatest = (chat: Chat, { sees }: { readonly sees: string }) =>
  inChat(chat).step('Goes to the latest message', {
    do: [press('Go to the latest message'), Act.waitFor(toLatest.absent())],
    see: [text(sees), ...isAtEnd],
    needs: [facts.readsUp(chat)],
    ends: [facts.readsUp(chat)],
  });

export const scrollsUpWhileItWrites = (
  ask: Lasting,
  { to: chat }: { readonly to: Chat },
) =>
  inChat(chat).step(`Says “${ask.prompt}”, and scrolls up`, {
    about: 'What is read stays where it is, and the button marks a new reply',
    do: [
      ...asksIn(ask),
      waitsFor(ask.begins),
      scrolls(chat, -1.5),
      Act.waitFor(toNew),
    ],
    see: [toNew],
    unless: [...AWAY, facts.busy(chat), facts.signedOut],
    gives: [facts.readsUp(chat), facts.busy(chat)],
  });

export const goesToNewReply = (
  ask: Lasting,
  { to: chat }: { readonly to: Chat },
) =>
  inChat(chat).step('Goes to the new reply', {
    do: [press('Go to the new reply'), waitsFor(ask.ends)],
    see: [...isRead(ask), ...isAtEnd],
    needs: [facts.readsUp(chat)],
    unless: AWAY,
    ends: [facts.readsUp(chat), facts.busy(chat)],
  });

export const opensAtEnd = (chat: Chat, { sees }: { readonly sees: string }) =>
  chats.step(`Comes back to “${chat.prompt}”, at its end`, {
    do: [Act.click(text(chat.prompt)), waitsFor(sees)],
    to: inChat(chat),
    see: isAtEnd,
    needs: [facts.chat(chat)],
  });
