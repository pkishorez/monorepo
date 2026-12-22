import { describe, expect, it } from 'vitest';
import { chooseTarget, saveTarget } from '../effects/choose.ts';
import type { Choosing } from '../effects/choose.ts';

const storage = () => {
  const kept = new Map<string, string>();
  return {
    kept,
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  };
};

const choosing = (
  over: Partial<Choosing> = {},
): Choosing & { readonly shown: Array<string> } => {
  const shown: Array<string> = [];
  return {
    isBuild: false,
    app: 'Shop',
    url: undefined,
    token: undefined,
    page: 'https://shop.example.com/cart',
    kept: storage(),
    saved: storage(),
    show: (page) => void shown.push(page),
    shown,
    ...over,
  };
};

describe('where a page dials, in development', () => {
  it('dials DevTools through its own site by default', () => {
    expect(chooseTarget(choosing())).toEqual({ url: '/__devtools' });
  });

  it('takes the app option over the switch, the saved address and the default', () => {
    const saved = storage();
    saveTarget(saved, 'Shop', { url: 'http://saved:1', token: 'saved' });
    expect(chooseTarget(choosing({ saved }))).toEqual({
      url: 'http://saved:1',
      token: 'saved',
    });
    expect(
      chooseTarget(
        choosing({
          saved,
          page: 'https://shop.example.com/?devtools=switched',
        }),
      ),
    ).toEqual({ url: 'http://saved:1', token: 'switched' });
    expect(
      chooseTarget(
        choosing({
          saved,
          url: 'ws://given:2',
          token: 'given',
          page: 'https://shop.example.com/?devtools=switched',
        }),
      ),
    ).toEqual({ url: 'ws://given:2', token: 'given' });
  });

  it('keeps an address for its app alone, and forgets it to use the default', () => {
    const saved = storage();
    saveTarget(saved, 'Shop', { url: 'http://saved:1' });
    expect(chooseTarget(choosing({ saved, app: 'Blog' }))).toEqual({
      url: '/__devtools',
    });
    saveTarget(saved, 'Shop', {});
    expect(chooseTarget(choosing({ saved }))).toEqual({
      url: '/__devtools',
    });
  });
});

describe('where a page dials, in a build', () => {
  it('dials nowhere without the switch, even with a URL and token', () => {
    expect(
      chooseTarget(
        choosing({
          isBuild: true,
          url: 'https://devtools.example.com',
          token: 'baked-in',
        }),
      ),
    ).toBeNull();
  });

  it('reads the switch, keeps it for the tab and takes it out of the address', () => {
    const asked = choosing({
      isBuild: true,
      page: 'https://shop.example.com/cart?devtools=secret&a=1#top',
    });
    expect(chooseTarget(asked)).toEqual({
      url: '/__devtools',
      token: 'secret',
    });
    expect(asked.shown).toEqual(['https://shop.example.com/cart?a=1#top']);
    const later = choosing({
      isBuild: true,
      page: 'https://shop.example.com/orders',
      kept: asked.kept,
    });
    expect(chooseTarget(later)).toEqual({
      url: '/__devtools',
      token: 'secret',
    });
    expect(later.shown).toEqual([]);
  });
});
