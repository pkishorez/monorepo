import { describe, expect, it } from 'vitest';
import { routes } from '../routes.ts';

describe('routes', () => {
  it('finds a page for each place in the app, and none anywhere else', () => {
    for (const path of [
      '/',
      '/color',
      '/feedback',
      '/gestures',
      '/haptics',
      '/recorder',
      '/updates',
      '/auth',
    ])
      expect(routes.read(path)._tag, path).toBe('Found');
    expect(routes.read('/nope')._tag).toBe('NotFound');
  });

  it('keeps a query field no Route reads, as written', () => {
    const read = routes.read('/updates?other=x');
    expect(read._tag === 'Found' && read.path).toBe('/updates?other=x');
  });
});
