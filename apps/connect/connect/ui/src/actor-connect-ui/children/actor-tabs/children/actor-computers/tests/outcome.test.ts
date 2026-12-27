import { describe, expect, it } from 'vitest';
import type { Place } from '../../../shared/index.ts';
import { pageOutcome } from '../shared/index.ts';

const todos: Place = { _tag: 'App', app: 'todos' };
const notes: Place = { _tag: 'App', app: 'notes' };

const seenAt = (at: Place) => ({
  model: { refused: 'No answer', changed: [], saidAt: todos },
  props: { connections: { connectServer: 'connect-1', computers: {} }, at },
});

describe('what came of a change', () => {
  it('is said on the page it was said on, and on no other', () => {
    expect(pageOutcome(seenAt({ ...todos })).refused).toBe('No answer');
    expect(pageOutcome(seenAt(notes)).refused).toBeNull();
  });
});
