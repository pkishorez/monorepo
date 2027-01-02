import { Act, Locator } from '@kestack/kabuki/fake';
import type { Lasting } from './asks.ts';
import { AWAY, button, facts, inChat, press } from './places.ts';
import type { Chat } from './places.ts';
import { asksIn, isRead, waitsFor } from './talking.ts';

const { text } = Locator;

const toLatest = button('Go to the latest message');

const toNew = button('Go to the new reply');

type Passed = ReadonlyArray<string>;

const readsUp = (past: Passed) => past.map((said) => Act.click(text(said)));

export const isAtEnd = [toLatest.absent(), toNew.absent()];

export const readsFurtherUp = (
  chat: Chat,
  { past }: { readonly past: Passed },
) =>
  inChat(chat).step('Reads further up', {
    do: [...readsUp(past), Act.waitFor(toLatest)],
    see: past.slice(-1).map(text),
    gives: [facts.readsUp(chat)],
  });

export const goesToLatest = (chat: Chat, { sees }: { readonly sees: string }) =>
  inChat(chat).step('Goes to the latest message', {
    do: [press('Go to the latest message'), Act.waitFor(toLatest.absent())],
    see: [text(sees), ...isAtEnd],
    needs: [facts.readsUp(chat)],
    ends: [facts.readsUp(chat)],
  });

export const readsUpWhileItWrites = (
  ask: Lasting,
  { to: chat, past }: { readonly to: Chat; readonly past: Passed },
) =>
  inChat(chat).step(`Says “${ask.prompt}”, and reads further up`, {
    about: 'What is read stays where it is, and the button marks a new reply',
    do: [
      ...asksIn(ask),
      waitsFor(ask.begins),
      ...readsUp(past),
      Act.waitFor(toNew),
    ],
    see: past.slice(-1).map(text),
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
