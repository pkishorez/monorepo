import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { themeScript } from '../script/index.ts';

declare const jsdom: { reconfigure(options: { url: string }): void };

beforeAll(() => {
  jsdom.reconfigure({ url: 'https://pr1-hybrid.example.app/' });
});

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
