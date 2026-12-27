import { describe, expect, it } from 'vitest';
import type { Place } from '../../../shared/index.ts';
import { pageOutcome } from '../shared/index.ts';

const macbook: Place = { _tag: 'Computer', computerId: 'ada-macbook' };
const mini: Place = { _tag: 'Computer', computerId: 'ada-mini' };

const seenAt = (at: Place) => ({
  model: { refused: 'No answer', removed: null, changed: [], saidAt: macbook },
  props: { connections: { connectServer: 'connect-1', computers: {} }, at },
});

describe('what came of a change', () => {
  it('is said on the page it was said on, and on no other', () => {
    expect(pageOutcome(seenAt({ ...macbook })).refused).toBe('No answer');
    expect(pageOutcome(seenAt(mini)).refused).toBeNull();
  });
});
