import type { Effect, Scope } from 'effect';
import type { AgentService, Client, Harness } from './contract/index.ts';
import { adapterOf } from './adapters/index.ts';
import { makeCore } from './agent.ts';

export const makeAgent = <C extends Client>(
  client: C,
): Effect.Effect<AgentService<C['harness'] & Harness>, never, Scope.Scope> =>
  makeCore(adapterOf(client)) as Effect.Effect<
    AgentService<C['harness'] & Harness>,
    never,
    Scope.Scope
  >;
