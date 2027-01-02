import { Act, Locator } from '@kestack/kabuki/fake';
import { accounts } from '../../../../fakes/index.ts';
import type { album, printing } from './asks.ts';
import {
  AWAY,
  button,
  CANT_TYPE,
  chats,
  facts,
  goesBack,
  inAgent,
  inChat,
  onMacbook,
  press,
} from './places.ts';
import type { Chat } from './places.ts';

const { label, role, text } = Locator;

type Album = typeof album;

const isHeld = (ask: Album) => `agents at work in “${ask.prompt}”`;

export const startsAgents = (ask: Album) =>
  chats.step(`Asks “${ask.prompt}”, and an agent starts`, {
    about: ask.about,
    do: [
      onMacbook(accounts.do.Answer({ parts: ask.answer })),
      onMacbook(accounts.do.HoldReplies()),
      Act.type(label('Ask the Assistant'), ask.prompt),
      press('Start a chat'),
      Act.waitFor(text('1 step')),
      Act.waitFor(text('2 steps')),
      Act.waitFor(button(`${ask.agents[0]}, working`)),
    ],
    to: inChat(ask),
    see: [button('Picture 1'), button('Stop the Assistant')],
    unless: [...CANT_TYPE, facts.signedOut, facts.chatGpt],
    gives: [facts.chat(ask), facts.busy(ask), isHeld(ask)],
  });

export const opensAgent = (ask: Album) =>
  inChat(ask).step(`Opens “${ask.agents[0]}”`, {
    do: [press(`${ask.agents[0]}, working`)],
    to: inAgent(ask, ask.agents[0], { level: 1 }),
    see: [
      role('heading', { name: ask.agents[0] }),
      text(`${ask.agents[0]}, and say what you found.`),
      button(`${ask.agents[1]}, working`),
    ],
    needs: [isHeld(ask)],
  });

export const opensAgentInside = (ask: Album) =>
  inAgent(ask, ask.agents[0], { level: 1 }).step(`Opens “${ask.agents[1]}”`, {
    do: [press(`${ask.agents[1]}, working`)],
    to: inAgent(ask, ask.agents[1], { level: 2 }),
    see: [
      role('heading', { name: ask.agents[1] }),
      text(`${ask.agents[1]}, and say what you found.`),
    ],
    needs: [isHeld(ask)],
  });

type Printing = typeof printing;

export const opensFailedAgent = (ask: Printing, { to: chat }: { to: Chat }) =>
  inChat(chat).step(`Opens “${ask.agent}”, which failed`, {
    do: [press(`${ask.agent}, failed`)],
    to: inAgent(chat, ask.agent, { level: 1 }),
    see: [
      role('heading', { name: ask.agent }),
      text('The printer has no paper.'),
    ],
    needs: [facts.said(ask, chat)],
  });

export const leavesFailedAgent = (ask: Printing, { to: chat }: { to: Chat }) =>
  inAgent(chat, ask.agent, { level: 1 }).step('Goes back to the chat', {
    do: [goesBack],
    to: inChat(chat),
    see: [text(ask.ends)],
  });

export const agentsFinish = (ask: Album) =>
  inAgent(ask, ask.agents[1], { level: 2 }).step('Sees it finish', {
    about: 'What it says shows at once, and the one that asked it goes on',
    do: [
      onMacbook(accounts.do.LetRepliesGo()),
      Act.waitFor(text('The light at dawn is the softest.')),
    ],
    see: [text('2 steps')],
    needs: [isHeld(ask)],
    unless: AWAY,
    ends: [facts.busy(ask), isHeld(ask)],
  });

export const goesUpToAgent = (ask: Album) =>
  inAgent(ask, ask.agents[1], { level: 2 }).step('Goes back to who asked it', {
    do: [goesBack],
    to: inAgent(ask, ask.agents[0], { level: 1 }),
    see: [
      button(`${ask.agents[1]}, done`),
      text('The roses go first, then the pond.'),
    ],
    unless: [isHeld(ask)],
  });

export const goesUpToChat = (ask: Album) =>
  inAgent(ask, ask.agents[0], { level: 1 }).step('Goes back to the chat', {
    do: [goesBack],
    to: inChat(ask),
    see: [button(`${ask.agents[0]}, done`), text(ask.ends)],
    unless: [isHeld(ask)],
  });
