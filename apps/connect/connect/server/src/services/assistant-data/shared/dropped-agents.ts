import { Effect } from 'effect';
import { connectServerTable } from '../../../db/index.ts';
import { readAgents } from './agents.ts';
import { forgetChat, readChats } from './chats.ts';
import { forgetSchedule, readSchedules } from './schedules.ts';
import { SURE } from './sure.ts';

const DROPPED = ['codex', 'antigravity'];

export const isDropped = ({ provider }: { readonly provider: string }) =>
  DROPPED.includes(provider);

const { agents } = connectServerTable.entities;

export const forgetDroppedAgents = Effect.gen(function* () {
  const dropped = (yield* readAgents).filter(isDropped);
  if (dropped.length === 0) return;
  const chats = (yield* readChats).filter((chat) =>
    dropped.some(({ agentId }) => agentId === chat.agentId),
  );
  const schedules = (yield* readSchedules).filter((schedule) =>
    chats.some(({ chatId }) => chatId === schedule.chatId),
  );
  yield* Effect.forEach(schedules, ({ scheduleId }) =>
    forgetSchedule(scheduleId),
  );
  yield* Effect.forEach(chats, ({ chatId }) => forgetChat(chatId));
  yield* Effect.forEach(dropped, ({ list, agentId }) =>
    agents.danger.hardDelete({ list, agentId }, SURE),
  );
});
