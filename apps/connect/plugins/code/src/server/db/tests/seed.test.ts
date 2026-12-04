import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { withTable } from '../../tests/world.ts';
import { LONG_SESSION, records, seedLongSession, sessions } from '../index.ts';

describe('the long Session fake mode seeds', () => {
  it('projects every kind of work, and is seeded once', () =>
    withTable(
      Effect.gen(function* () {
        yield* seedLongSession(10);
        yield* seedLongSession(10);
        const session = yield* sessions.get(LONG_SESSION);
        expect(session?.value.title).toBe('A long Session, 10 turns');
        const target = {
          session: LONG_SESSION,
          harness: 'claude' as const,
          native: 'long-native',
        };
        const page = yield* records.page([{ target, upTo: null }], null, 500);
        const parts = page.messages.flatMap((message) => message.parts);
        const kinds = new Set(
          parts.flatMap((part) => (part.type === 'tool' ? [part.kind] : [])),
        );
        expect([...kinds].sort()).toEqual(
          [
            'agent',
            'command',
            'edit',
            'mcp',
            'read',
            'search',
            'todo',
            'web',
          ].sort(),
        );
        expect(parts.filter((part) => part.type === 'prompt')).toHaveLength(10);
        expect(parts.filter((part) => part.type === 'end')).toHaveLength(10);
        expect(
          page.messages.some((message) => message.agent === 'toolu_3_1'),
        ).toBe(true);
        expect(page.older).toBeNull();
      }),
    ));
});
