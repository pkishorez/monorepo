import { describe, expect, it } from 'vitest';
import { statusOf, urlOf } from '../shared/index.js';

const tab = (name: string, url: string, leftAt: number | null = null) => ({
  name,
  app: 'hybrid',
  environment: 'default',
  url,
  origin: null,
  connectedAt: 0,
  leftAt,
});

const seen = (tabs: ReadonlyArray<ReturnType<typeof tab>>) => ({
  props: { name: 'beside-hybrid' },
  data: {
    open: {
      value: {
        _tag: 'Success' as const,
        value: { tabs },
        fetching: false,
        stale: false,
      },
    },
  },
});

describe('urlOf', () => {
  it('is where the tab’s page is now, as it follows the app’s navigation', () => {
    expect(
      urlOf(
        seen([
          tab('calm-otter', 'http://127.0.0.1:14400/fakes/hybrid/'),
          tab('beside-hybrid', 'http://127.0.0.1:14400/fakes/hybrid/cart'),
        ]),
      ),
    ).toBe('http://127.0.0.1:14400/fakes/hybrid/cart');
  });

  it('is nothing once the tab has left, or before it connects', () => {
    expect(
      urlOf(seen([tab('beside-hybrid', 'http://x/fakes/hybrid/', 1)])),
    ).toBeNull();
    expect(urlOf(seen([]))).toBeNull();
  });
});

describe('statusOf', () => {
  it('is connecting until DevTools has heard the tab', () => {
    expect(
      statusOf({
        props: { name: 'beside-hybrid' },
        data: { open: { value: { _tag: 'Pending' as const } } },
      }),
    ).toBe('connecting');
    expect(statusOf(seen([tab('calm-otter', 'http://x/')]))).toBe('connecting');
  });

  it('is open while the tab is there, and closed once it has left', () => {
    expect(statusOf(seen([tab('beside-hybrid', 'http://x/')]))).toBe('open');
    expect(statusOf(seen([tab('beside-hybrid', 'http://x/', 1)]))).toBe(
      'closed',
    );
  });
});
