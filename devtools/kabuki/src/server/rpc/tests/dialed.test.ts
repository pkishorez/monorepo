import { describe, expect, it } from 'vitest';
import {
  CONNECT_PATH,
  DEFAULT_ENVIRONMENT,
  DEVTOOLS_PATH,
  PROTOCOL,
  dialUrl,
  dialedOf,
  versionRefusal,
} from '../contract/index.ts';
import type { Dialed } from '../contract/index.ts';

const asked: Dialed = {
  name: 'quiet-otter',
  url: 'http://localhost:5173/?a=1',
  app: 'Diary',
  kind: 'Page',
  isOnFakes: true,
  environment: 'localhost:5173',
  takeOver: false,
  protocol: PROTOCOL,
};

describe('the query a Kabuki Session dials with', () => {
  it('dials /kabuki/connect with who asks and its protocol, over ws for an http URL, and reads back the same', () => {
    const url = new URL(dialUrl('http://127.0.0.1:14400', asked));
    expect(url.protocol).toBe('ws:');
    expect(url.pathname).toBe(CONNECT_PATH);
    const { takeOver, protocol, isOnFakes, ...rest } = asked;
    expect([takeOver, isOnFakes]).toEqual([false, true]);
    expect(Object.fromEntries(url.searchParams)).toEqual({
      ...rest,
      'on-fakes': '1',
      protocol: String(protocol),
    });
    expect(dialedOf(`${url.pathname}${url.search}`)).toEqual(asked);
  });

  it('asks to take the name over only when told to', () => {
    const url = dialUrl('http://127.0.0.1:14400', { ...asked, takeOver: true });
    expect(new URL(url).searchParams.get('take-over')).toBe('1');
    expect(dialedOf(url).takeOver).toBe(true);
  });

  it('says a program is one, and reads any other kind as a page', () => {
    const url = dialUrl('http://127.0.0.1:14400', {
      ...asked,
      kind: 'Program',
      isOnFakes: false,
    });
    expect(dialedOf(url).kind).toBe('Program');
    expect(dialedOf(`${CONNECT_PATH}?kind=Robot`).kind).toBe('Page');
  });

  it('reads a query that says little: the app as its name, the default Environment, protocol 0', () => {
    expect(dialedOf(`${CONNECT_PATH}?app=Diary`)).toEqual({
      name: 'Diary',
      url: '',
      app: 'Diary',
      kind: 'Page',
      isOnFakes: false,
      environment: DEFAULT_ENVIRONMENT,
      takeOver: false,
      protocol: 0,
    });
  });

  it("dials /__devtools on the page's origin when given that path, over wss for an https page", () => {
    const url = new URL(
      dialUrl(DEVTOOLS_PATH, {
        ...asked,
        url: 'https://app.trycloudflare.com/notes',
      }),
    );
    expect(url.origin).toBe('wss://app.trycloudflare.com');
    expect(url.pathname).toBe(`/__devtools${CONNECT_PATH}`);
  });

  it("keeps a whole URL's own path before /kabuki/connect", () => {
    const url = new URL(dialUrl('https://devtools.example.com/team/', asked));
    expect(url.origin).toBe('wss://devtools.example.com');
    expect(url.pathname).toBe(`/team${CONNECT_PATH}`);
  });
});

describe('the protocol a page dials with', () => {
  it('is refused as older below this protocol, newer above it, and taken when the same', () => {
    expect(versionRefusal(0)).toBe('PageOlder');
    expect(versionRefusal(PROTOCOL - 1)).toBe('PageOlder');
    expect(versionRefusal(PROTOCOL)).toBeNull();
    expect(versionRefusal(PROTOCOL + 1)).toBe('PageNewer');
  });
});
