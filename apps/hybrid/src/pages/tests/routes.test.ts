import { describe, expect, it } from 'vitest';
import { NOTIFICATION_TARGETS } from '../notifications.ts';
import { routes } from '../routes.ts';

describe('routes', () => {
  it('finds a page for every path a notification or a Live Status opens', () => {
    for (const { path } of [
      ...NOTIFICATION_TARGETS,
      { path: '/live-status' },
      { path: '/sync' },
    ])
      expect(routes.read(path)._tag).toBe('Found');
  });

  it('keeps the Self-test query a deep link carries', () => {
    const read = routes.read('/self-test?auto=1&run=r1');
    expect(read._tag === 'Found' && read.route).toMatchObject({
      _tag: 'SelfTest',
      query: { auto: '1', run: 'r1' },
    });
    expect(routes.path(routes.SelfTest({ auto: '1' }))).toBe(
      '/self-test?auto=1',
    );
  });

  it('drops a query field no Route reads, as a redirect', () => {
    const read = routes.read('/self-test?auto=1&other=x');
    expect(read._tag === 'Redirect' && routes.path(read.to)).toBe(
      '/self-test?auto=1',
    );
  });

  it('finds no page at an unknown path', () => {
    expect(routes.read('/nope')._tag).toBe('NotFound');
  });
});
