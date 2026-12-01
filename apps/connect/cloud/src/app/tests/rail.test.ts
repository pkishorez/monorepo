import { describe, expect, it } from 'vitest';
import { currentOf, router } from '../logic/shared/index.ts';

const page = (route: object) =>
  route as unknown as Parameters<typeof currentOf>[0];

describe('which rail entry the route is in', () => {
  it('is Home for Home, a Computer and an Instance’s Status Page', () => {
    expect(currentOf(page(router.Home()))).toBe('home');
    expect(currentOf(page(router.Computer({ id: 'ada' })))).toBe('home');
    expect(
      currentOf(
        page(router.Status({ id: 'ada', plugin: 'todos', instance: 'work' })),
      ),
    ).toBe('home');
  });

  it('is Settings for any of its sections', () => {
    expect(currentOf(page(router.Settings({ section: 'appearance' })))).toBe(
      'settings',
    );
  });

  it('is the Plugin for its root and every page under it', () => {
    expect(currentOf({ _tag: 'bot' })).toBe('bot');
    expect(currentOf({ _tag: 'todos' })).toBe('todos');
  });

  it('is Home where the route names nothing', () => {
    expect(currentOf(undefined)).toBe('home');
    expect(currentOf({ _tag: 'nothing-like-this' })).toBe('home');
  });
});
