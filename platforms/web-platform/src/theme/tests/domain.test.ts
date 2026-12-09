/**
 * @vitest-environment jsdom
 * @vitest-environment-options { "url": "https://pr1-hybrid.example.app/" }
 */
import { afterEach, describe, expect, it } from 'vitest';
import { themeScript } from '../script/index.ts';

/*
 * Where the pick is kept, on a host inside a site: on the site's own
 * domain, the widest the browser accepts, so every app on it shares one.
 */

const cookie = Object.getOwnPropertyDescriptor(Document.prototype, 'cookie')!;

const recordWrites = () => {
  const writes: string[] = [];
  Object.defineProperty(document, 'cookie', {
    configurable: true,
    get: () => cookie.get!.call(document),
    set: (value: string) => {
      writes.push(value);
      cookie.set!.call(document, value);
    },
  });
  return writes;
};

afterEach(() => {
  delete (document as { cookie?: string }).cookie;
  window.dispatchEvent(new Event('ui-theme:stop'));
});

describe('the shared cookie', () => {
  it('is kept on the site, for a year, sent only over https', () => {
    const writes = recordWrites();
    window.eval(themeScript());
    window.dispatchEvent(
      new CustomEvent('ui-theme:switch', { detail: 'forest' }),
    );
    expect(writes.find((write) => write.startsWith('kui-theme='))).toBe(
      'kui-theme=forest; Path=/; Max-Age=31536000; SameSite=Lax; Domain=example.app; Secure',
    );
    expect(document.cookie).toBe('kui-theme=forest');
  });
});
