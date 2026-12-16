import type { Generations } from '@kestack/connect-plugin-contract/package';
import agents from '../agent/agents.snapshot.json' with { type: 'json' };
import chats from '../agent/chats.snapshot.json' with { type: 'json' };
import heartbeat from '../heartbeat/heartbeat.snapshot.json' with { type: 'json' };

export const CLI_CONTRACTS: Generations = {
  heartbeat: heartbeat.generation,
  agents: agents.generation,
  chats: chats.generation,
};

export const brokenContracts = (
  reported: Generations | null,
  own: Generations,
): ReadonlyArray<string> =>
  reported === null
    ? []
    : Object.keys(own).filter(
        (name) => Object.hasOwn(reported, name) && reported[name] !== own[name],
      );
