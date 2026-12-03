import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { withStore } from '../../../tests/world.ts';
import { LONG_SESSION, seedLongSession } from '../fake/index.ts';

describe('the long Session fake mode seeds', () => {
  it('projects every kind of work, and is seeded once', () =>
    withStore((store) =>
      Effect.gen(function* () {
        yield* seedLongSession(store, 10);
        yield* seedLongSession(store, 10);
        const session = yield* store.sessions.get(LONG_SESSION);
        expect(session?.value.title).toBe('A long Session, 10 turns');
        const target = {
          session: LONG_SESSION,
          harness: 'claude' as const,
          native: 'long-native',
        };
        const page = yield* store.records.page(
          [{ target, upTo: null }],
          null,
          500,
        );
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
