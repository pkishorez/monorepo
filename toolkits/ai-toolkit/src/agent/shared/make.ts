import type { Effect, Scope } from 'effect';
import type { AgentService, Client, Harness } from '../contract/index.ts';
import type { Adapter } from './adapter.ts';
import { makeCore } from './agent.ts';
import { antigravityAdapter } from './antigravity.ts';
import { claudeAdapter } from './claude.ts';
import { codexAdapter } from './codex.ts';
import { opencodeAdapter } from './opencode.ts';

const adapterOf = (client: Client): Adapter => {
  switch (client.harness) {
    case 'claude':
      return claudeAdapter(client) as Adapter;
    case 'codex':
      return codexAdapter(client) as Adapter;
    case 'opencode':
      return opencodeAdapter(client) as Adapter;
    case 'antigravity':
      return antigravityAdapter(client) as Adapter;
  }
};

export const makeAgent = <C extends Client>(
  client: C,
): Effect.Effect<AgentService<C['harness'] & Harness>, never, Scope.Scope> =>
  makeCore(adapterOf(client)) as Effect.Effect<
    AgentService<C['harness'] & Harness>,
    never,
    Scope.Scope
  >;
