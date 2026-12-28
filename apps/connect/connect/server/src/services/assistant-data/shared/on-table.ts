import { Effect, Layer } from 'effect';
import { defaultBroadcaster } from '@kestack/std-toolkit/core';
import type { ConnectServerTable } from '../../../db/index.ts';
import { AssistantData, NotKept } from '../contract/index.ts';
import { keepAgent, readAgents } from './agents.ts';

const kept = Effect.mapError(
  (cause: { readonly message: string }) =>
    new NotKept({
      message: `Connect could not keep this on this Computer: ${cause.message}`,
    }),
);

export const assistantDataOn = <E, R>(
  storage: Layer.Layer<ConnectServerTable, E, R>,
) =>
  Layer.effect(AssistantData)(
    Effect.gen(function* () {
      const table = yield* Effect.context<ConnectServerTable>();
      return {
        agents: readAgents.pipe(Effect.provideContext(table), kept),
        keepAgent: (agent) =>
          keepAgent(agent).pipe(Effect.provideContext(table), kept),
      };
    }),
  ).pipe(Layer.provide(storage), Layer.provideMerge(defaultBroadcaster));
