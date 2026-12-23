import { describe, expect, it } from 'vitest';
import type { Place } from '../../../shared/index.ts';
import { outcomeOf } from '../shared/index.ts';

const todos: Place = { _tag: 'App', app: 'todos' };
const notes: Place = { _tag: 'App', app: 'notes' };

const seenAt = (at: Place) => ({
  model: { refused: 'No answer', changed: [], saidAt: todos },
  props: { connections: {}, at },
});

describe('what came of a change', () => {
  it('is said on the page it was said on, and on no other', () => {
    expect(outcomeOf(seenAt({ ...todos })).refused).toBe('No answer');
    expect(outcomeOf(seenAt(notes)).refused).toBeNull();
  });
});
