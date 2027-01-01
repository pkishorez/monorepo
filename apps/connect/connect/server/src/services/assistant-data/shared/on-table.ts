import { Effect, Layer, Stream } from 'effect';
import { defaultBroadcaster } from '@kestack/std-toolkit/core';
import type { DatabaseError } from '@kestack/std-toolkit/table';
import type { ConnectServerTable } from '../../../db/index.ts';
import { AssistantData, NotKept } from '../contract/index.ts';
import { keepAgent, readAgents } from './agents.ts';
import { forgetChat, forgetMessages, keepChat, readChats } from './chats.ts';
import { forgetDroppedAgents, isDropped } from './dropped-agents.ts';
import { forgetMemory, keepMemory, readMemories } from './memories.ts';
import { readMessages, say } from './messages.ts';
import { forgetSchedule, keepSchedule, readSchedules } from './schedules.ts';

const notKept = ({ reason }: DatabaseError) =>
  new NotKept({
    message: `Connect could not keep this on this Computer: ${
      reason._tag === 'OperationFailed' ? reason.cause : reason._tag
    }`,
  });

export const assistantDataOn = <E, R>(
  storage: Layer.Layer<ConnectServerTable, E, R>,
) =>
  Layer.effect(AssistantData)(
    Effect.gen(function* () {
      const table = yield* Effect.context<ConnectServerTable>();
      const kept = <A>(
        work: Effect.Effect<A, DatabaseError, ConnectServerTable>,
      ) => work.pipe(Effect.provideContext(table), Effect.mapError(notKept));
      yield* Effect.catch(kept(forgetDroppedAgents), ({ message }) =>
        Effect.logWarning(message),
      );
      return {
        agents: Effect.map(kept(readAgents), (all) =>
          all.filter((agent) => !isDropped(agent)),
        ),
        keepAgent: (agent) => kept(keepAgent(agent)),
        chats: kept(readChats),
        keepChat: (chat) => kept(keepChat(chat)),
        forgetChat: (chatId) => kept(forgetChat(chatId)),
        forgetMessages: (chatId) => kept(forgetMessages(chatId)),
        schedules: kept(readSchedules),
        keepSchedule: (schedule) => kept(keepSchedule(schedule)),
        forgetSchedule: (scheduleId) => kept(forgetSchedule(scheduleId)),
        memories: kept(readMemories),
        keepMemory: (memory) => kept(keepMemory(memory)),
        forgetMemory: (memoryId) => kept(forgetMemory(memoryId)),
        say: (chatId, said, due) => kept(say(chatId, said, due)),
        messages: (chatId, after) =>
          readMessages(chatId, after).pipe(
            Stream.provideContext(table),
            Stream.mapError(notKept),
          ),
      };
    }),
  ).pipe(Layer.provide(storage), Layer.provideMerge(defaultBroadcaster));
