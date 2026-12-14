import type { Caller } from '@kestack/connect-plugin-contract/shared';
import { describe, expect, it } from 'vitest';
import { Door, mayCall, type Target } from '../index.js';

type Rule = 'always' | 'never' | 'own Plugin' | 'own Plugin and Computer';

const RULES: Record<Caller['_tag'], Record<Door, Rule>> = {
  You: {
    ui: 'always',
    rpc: 'always',
    files: 'always',
    mcp: 'always',
    restart: 'always',
    live: 'always',
    agents: 'always',
    chats: 'always',
  },
  Plugin: {
    ui: 'own Plugin',
    rpc: 'own Plugin',
    files: 'own Plugin',
    mcp: 'own Plugin',
    restart: 'own Plugin',
    live: 'own Plugin',
    agents: 'never',
    chats: 'never',
  },
  Bot: {
    ui: 'never',
    rpc: 'never',
    files: 'never',
    mcp: 'always',
    restart: 'never',
    live: 'never',
    agents: 'never',
    chats: 'never',
  },
  Chat: {
    ui: 'never',
    rpc: 'never',
    files: 'never',
    mcp: 'own Plugin and Computer',
    restart: 'never',
    live: 'never',
    agents: 'never',
    chats: 'never',
  },
};

const CALLERS: ReadonlyArray<Caller> = [
  { _tag: 'You' },
  { _tag: 'Plugin', name: 'todos' },
  { _tag: 'Bot' },
  { _tag: 'Chat', plugin: 'todos', computer: 'c1' },
];

const PLUGINS = ['todos', 'notes'] as const;

const COMPUTERS = ['c1', 'c2', undefined] as const;

const expected = (rule: Rule, target: Target) => {
  switch (rule) {
    case 'always':
      return true;
    case 'never':
      return false;
    case 'own Plugin':
      return target.plugin === 'todos';
    case 'own Plugin and Computer':
      return target.plugin === 'todos' && target.computer === 'c1';
  }
};

describe('the whole mayCall truth table', () => {
  it('names a rule for every caller and every door', () => {
    for (const caller of CALLERS)
      expect(Object.keys(RULES[caller._tag]).sort()).toEqual(
        [...Door.literals].sort(),
      );
  });

  for (const caller of CALLERS)
    for (const door of Door.literals)
      for (const plugin of PLUGINS)
        for (const computer of COMPUTERS) {
          const target: Target = { plugin, door, computer };
          const rule = RULES[caller._tag][door];
          it(`${caller._tag} → ${plugin}/${door} on ${computer ?? 'no Computer'}: ${rule}`, () =>
            expect(mayCall(caller, target)).toBe(expected(rule, target)));
        }
});
