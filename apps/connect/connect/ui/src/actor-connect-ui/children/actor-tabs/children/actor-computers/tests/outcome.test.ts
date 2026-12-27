import { describe, expect, it } from 'vitest';
import type { Place } from '../../../shared/index.ts';
import { pageOutcome } from '../shared/index.ts';

const computers: Place = { _tag: 'Computers' };
const settings: Place = { _tag: 'Settings' };

const seenAt = (at: Place) => ({
  model: {
    refused: 'No answer',
    removed: null,
    changed: [],
    saidAt: computers,
  },
  props: { connections: { connectServer: 'connect-1', computers: {} }, at },
});

describe('what came of a change', () => {
  it('is said on the page it was said on, and on no other', () => {
    expect(pageOutcome(seenAt({ ...computers })).refused).toBe('No answer');
    expect(pageOutcome(seenAt(settings)).refused).toBeNull();
  });
});
