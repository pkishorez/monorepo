import { Effect, Option } from 'effect';
import { afterEach, describe, expect, it } from 'vitest';
import { installedBuild, shellBehind } from '../installed.ts';
import { parseShellPath } from '../open-url.ts';

const page = globalThis as unknown as Record<string, unknown>;

afterEach(() => {
  delete page['kestackShell'];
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
