import { Act, Locator } from '@kestack/kabuki/fake';
import { codingAgents, macbook, net } from '../../../../fakes/index.ts';
import type { Ask } from './asks.ts';
import {
  button,
  CLAUDE,
  facts,
  goesBack,
  inChat,
  onMacbook,
  press,
  whileWriting,
} from './places.ts';
import type { Chat } from './places.ts';

const { label, text } = Locator;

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

const inQueue = text('In queue');

export const saysAndStartsAway = (more: Ask, chat: Chat, next: Ask) =>
  inChat(chat).step(`The line drops, and you say more and start another chat`, {
    do: [
      ...lines.map((line) => net.do.Cut(line)),
      Act.waitFor(text(away)),
      Act.type(label('Reply'), more.prompt),
      press('Send reply'),
      Act.waitFor(inQueue),
      goesBack,
      Act.waitFor(inQueue),
      Act.type(label('Ask the Assistant'), next.prompt),
      press('Start a chat'),
    ],
    to: inChat(next),
    see: [inQueue, text(away)],
    gives: [facts.noLine, facts.said(more, chat), facts.chat(next)],
  });

export const bothAreSent = (more: Ask, chat: Chat, next: Ask) =>
  inChat(next).step('The line is back, and both are sent', {
    do: [
      ...[more, next].map(({ answer }) =>
        onMacbook(codingAgents.do.Answer({ parts: answer })),
      ),
      ...lines.map((line) => net.do.Restore(line)),
      Act.waitFor(text(next.ends)),
      goesBack,
      Act.click(text(chat.prompt)),
    ],
    to: inChat(chat),
    see: [text(more.ends), inQueue.absent(), text(away).absent()],
    needs: [facts.said(more, chat), facts.chat(next)],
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
