import { expect, it } from 'vitest';
import type { AgentSeen } from '../../../../../../../../../../replica/index.ts';
import { favouriteFor } from '../../../../../../../shared/index.ts';
import { agentsToAsk, favouritesHere, isWaiting } from '../shared/index.ts';

const agent = (agentId: string): AgentSeen => ({
  agentId,
  provider: 'claude',
  name: agentId,
  takesKey: false,
  isChecking: false,
  usage: null,
  signIn: null,
  status: null,
});

const [CLAUDE, WORK] = [agent('claude'), agent('work')] as const;

const on = (
  agents: ReadonlyArray<AgentSeen> | null,
  isHere = false,
  computerId = 'ada-studio',
) =>
  ({
    props: { computer: { computerId }, onlyAgent: null, chosen: null, isHere },
    data: {
      agents: {
        value:
          agents === null
            ? { _tag: 'Pending' }
            : { _tag: 'Success', value: { agents } },
      },
      favourites: {
        value: {
          _tag: 'Success',
          value: {
            favourites: [
              favouriteFor('ada-studio', WORK, 'opus'),
              favouriteFor('ada-studio', WORK, 'sonnet'),
            ],
          },
        },
      },
    },
  }) as unknown as Parameters<typeof agentsToAsk>[0];

it('asks another Computer only about the accounts of its Favourites', () => {
  expect(agentsToAsk(on([CLAUDE, WORK]))).toEqual(['work']);
  expect(agentsToAsk(on([CLAUDE, WORK], true))).toEqual(['claude', 'work']);
});

it('waits for a Computer that has Favourites and was never reached', () => {
  expect(isWaiting(on(null))).toBe(true);
  expect(favouritesHere(on(null))).toEqual([]);
  expect(isWaiting(on(null, false, 'ada-mini'))).toBe(false);
  expect(isWaiting(on([CLAUDE]))).toBe(false);
});
