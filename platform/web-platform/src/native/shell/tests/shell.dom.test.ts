import { Effect, Option } from 'effect';
import { afterEach, describe, expect, it } from 'vitest';
import { defineShell } from '../config.ts';
import { installedBuild, shellBehind } from '../installed.ts';
import { parseShellPath } from '../open-url.ts';

const page = globalThis as unknown as Record<string, unknown>;

afterEach(() => {
  delete page['kestackShell'];
});

const valid = {
  id: 'app.example.notes',
  name: 'Notes',
  url: 'https://notes.example.app',
  build: 3,
  minBuild: 2,
};

describe('defineShell', () => {
  it('hands back a valid config', () => {
    expect(defineShell(valid)).toBe(valid);
  });

  it.each([
    [{ id: 'Notes' }, /reverse domain/],
    [{ url: 'http://notes.example.app' }, /https/],
    [{ build: 0 }, /build/],
    [{ minBuild: 4 }, /minBuild/],
    [{ updateUrl: 'http://notes.example.app/download' }, /updateUrl/],
    [{ desktop: { width: 0 } }, /desktop\.width/],
    [{ mobile: { pages: '../web' } }, /mobile\.pages/],
    [{ mobile: { pages: '/srv/web' } }, /mobile\.pages/],
    [{ mobile: { allowNavigation: ['https://auth.example.app'] } }, /host/],
  ])('refuses %o', (change, message) => {
    expect(() => defineShell({ ...valid, ...change })).toThrow(message);
  });

  it('accepts the mobile shells’ own pages and the hosts they may go to', () => {
    const own = {
      ...valid,
      mobile: {
        pages: 'web',
        allowNavigation: ['auth.example.app', '*.example.app'],
      },
    };
    expect(defineShell(own)).toBe(own);
  });

  it('accepts optional icon, updateUrl, and desktop settings', () => {
    const full = {
      ...valid,
      icon: 'public/icon.icns',
      updateUrl: 'https://notes.example.app/download',
      desktop: {
        width: 1400,
        height: 900,
        minWidth: 400,
        minHeight: 500,
        permissions: ['notifications'],
        category: 'public.app-category.productivity',
      },
    };
    expect(defineShell(full)).toBe(full);
  });
});

describe('the installed shell', () => {
  it('is none in a browser, which is never behind', async () => {
    expect(await Effect.runPromise(installedBuild)).toEqual(Option.none());
    expect(await Effect.runPromise(shellBehind(99))).toBe(false);
  });

  it("is the desktop shell's build", async () => {
    page['kestackShell'] = {
      platform: 'desktop',
      os: 'macos',
      build: 4,
      plugins: [],
      call: () => Promise.resolve({ ok: true, value: null }),
      on: () => () => undefined,
    };
    expect(await Effect.runPromise(installedBuild)).toEqual(Option.some(4));
    expect(await Effect.runPromise(shellBehind(4))).toBe(false);
    expect(await Effect.runPromise(shellBehind(5))).toBe(true);
  });
});

describe('parseShellPath', () => {
  it('accepts internal paths and open URLs while ignoring auth and external URLs', () => {
    expect(parseShellPath('/downloads')).toBe('/downloads');
    expect(parseShellPath('/live-status?tab=try#top')).toBe(
      '/live-status?tab=try#top',
    );
    expect(parseShellPath('app.kishore.hybrid://open/downloads')).toBe(
      '/downloads',
    );
    expect(parseShellPath('app.kishore.connect://open/sync?run=1#now')).toBe(
      '/sync?run=1#now',
    );
    expect(
      parseShellPath('app.kishore.hybrid://signed-in?code=abc'),
    ).toBeNull();
    expect(parseShellPath('//evil.example/phish')).toBeNull();
    expect(parseShellPath('https://evil.example/downloads')).toBeNull();
  });
});
