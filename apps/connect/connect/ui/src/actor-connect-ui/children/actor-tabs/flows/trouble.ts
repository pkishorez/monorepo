import { Locator } from '@kestack/kabuki/fake';
import { codingAgents, macbook, net } from '../../../../fakes/index.ts';
import {
  button,
  CLAUDE,
  facts,
  inChat,
  onMacbook,
  whileWriting,
} from './places.ts';
import type { Chat } from './places.ts';

const { text } = Locator;

const lines = [macbook.address, macbook.launcher].map((host) => ({ host }));

const away = `${macbook.name} is away`;

export const lineDrops = (chat: Chat) =>
  whileWriting(chat).step(`The line to ${macbook.name} drops`, {
    do: lines.map((line) => net.do.Cut(line)),
    to: inChat(chat),
    see: [text(away), button('Send reply').absent()],
    gives: [facts.noLine],
  });

export const lineIsBack = (chat: Chat) =>
  inChat(chat).step(`The line to ${macbook.name} is back`, {
    do: lines.map((line) => net.do.Restore(line)),
    see: [text(away).absent()],
    ends: [facts.noLine],
  });

export const computerTurnsOff = (chat: Chat) =>
  whileWriting(chat).step(`${macbook.name} is turned off`, {
    do: [onMacbook(macbook.power.do.TurnOff())],
    to: inChat(chat),
    see: [text(away), button('Send reply').absent()],
    gives: [facts.noPower],
  });

export const computerTurnsOn = (chat: Chat) =>
  inChat(chat).step(`${macbook.name} is turned on again`, {
    do: [onMacbook(macbook.power.do.TurnOn())],
    see: [text('Connect restarted before this was done.'), text(away).absent()],
    ends: [facts.noPower, facts.busy(chat)],
  });

export const claudeSignsOut = (chat: Chat) =>
  inChat(chat).step('Claude is signed out', {
    do: [onMacbook(codingAgents.do.SignOut(CLAUDE))],
    gives: [facts.signedOut],
  });

export const claudeSignsIn = (chat: Chat) =>
  inChat(chat).step('Claude is signed in to again', {
    do: [
      onMacbook(
        codingAgents.do.SignIn({
          ...CLAUDE,
          account: 'ada@kestack.dev',
          plan: 'Max',
        }),
      ),
    ],
    ends: [facts.signedOut],
  });
