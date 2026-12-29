import { afterEach, describe, expect, it } from 'vitest';
import { resolveUrl } from './url.ts';

const withLocation = (href: string | undefined) => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'location');
  Object.defineProperty(globalThis, 'location', {
    value: href === undefined ? undefined : { href },
    configurable: true,
    writable: true,
  });
  return () => {
    if (descriptor) Object.defineProperty(globalThis, 'location', descriptor);
    else delete (globalThis as { location?: unknown }).location;
  };
};

let restore: (() => void) | undefined;
afterEach(() => {
  restore?.();
  restore = undefined;
});

const page = 'https://example.com/app';

describe('resolveUrl', () => {
  it.each([
    [page, '/rpc/chat', 'wss://example.com/rpc/chat'],
    ['http://localhost:5173/app', '/rpc', 'ws://localhost:5173/rpc'],
    [`${page}?a=1#top`, '/rpc?b=2#frag', 'wss://example.com/rpc?b=2'],
    [page, 'ws://other.test/rpc', 'ws://other.test/rpc'],
    [page, 'wss://other.test/rpc', 'wss://other.test/rpc'],
    [page, 'https://other.test/rpc', 'wss://other.test/rpc'],
    [undefined, 'wss://other.test/rpc', 'wss://other.test/rpc'],
  ])('on the page %s, %s is %s', (href, url, resolved) => {
    restore = withLocation(href);
    expect(resolveUrl(url)).toBe(resolved);
  });

  it('throws a descriptive error for a relative url with no location', () => {
    restore = withLocation(undefined);
    expect(() => resolveUrl('/rpc')).toThrow(/no globalThis\.location/);
  });
});
