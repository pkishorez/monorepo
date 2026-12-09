// @vitest-environment jsdom
import { Effect, Option } from 'effect';
import { afterEach, describe, expect, it } from 'vitest';
import { defineShell } from '../config.ts';
import { installedBuild, shellBehind } from '../installed.ts';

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
  ])('refuses %o', (change, message) => {
    expect(() => defineShell({ ...valid, ...change })).toThrow(message);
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
