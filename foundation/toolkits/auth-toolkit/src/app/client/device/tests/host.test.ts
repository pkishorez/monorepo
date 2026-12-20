import { Effect } from 'effect';
import { describe, expect, it, vi } from 'vitest';
import { hostname } from '../host.js';

vi.mock('node:os', () => ({}));

describe('hostname', () => {
  it('is undefined where the bundler gives an empty node:os', async () => {
    expect(await Effect.runPromise(hostname)).toBeUndefined();
  });
});
