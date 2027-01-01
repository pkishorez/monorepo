import { expect, it } from 'vitest';
import { runsWith } from '../shared/index.ts';

it('sends a message with what its chat is set to, and says the usual speed out loud', () => {
  expect(runsWith({ model: 'opus', effort: 'high', speed: null })).toEqual({
    model: { id: 'opus', effort: 'high', speed: 'standard' },
  });
  expect(runsWith({ model: null, effort: null, speed: 'fast' })).toEqual({
    model: { speed: 'fast' },
  });
});
