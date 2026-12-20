import { describe, expect, it } from 'vitest';
import { routes } from '../routes.ts';

describe('routes', () => {
  it('finds a page for each place in the app', () => {
    for (const path of ['/', '/haptics', '/updates', '/auth'])
      expect(routes.read(path)._tag).toBe('Found');
  });

  it('keeps a query field no Route reads, as written', () => {
    const read = routes.read('/updates?other=x');
    expect(read._tag === 'Found' && read.path).toBe('/updates?other=x');
  });

  it('finds no page at an unknown path', () => {
    expect(routes.read('/nope')._tag).toBe('NotFound');
  });
});
