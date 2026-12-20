import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { desktopPlugin } from '../../../plugin/index.ts';
import { appLinks } from '../links.ts';
import {
  answerOf,
  DEFAULT_PERMISSIONS,
  desktopOs,
  isPermissionAllowed,
  pluginHost,
} from '../plugins.ts';

const shell = {
  id: 'app.example.notes',
  name: 'Notes',
  url: 'https://notes.example.app',
  desktop: { build: 1 },
};

interface Greeter {
  hello(options: { name: string }): Promise<{ text: string }>;
  addListener(event: string, listener: () => void): Promise<unknown>;
}

const greeter = desktopPlugin<Greeter>('Greeter', ({ emit }) => ({
  hello: async ({ name }) => {
    if (name === '')
      throw Object.assign(new Error('No name.'), { code: 'Failed' });
    emit('greeted', name);
    return { text: `Hello, ${name}` };
  },
}));

const website = {
  url: 'https://notes.example.app',
  builtIn: '/app/web',
  serve: () => undefined,
};

const host = (emit = vi.fn()) =>
  pluginHost({
    shell,
    carried: {},
    website,
    holds: (url: string) => url.startsWith('https://notes.example.app/'),
    dataRoot: mkdtempSync(join(tmpdir(), 'desktop-host-')),
    os: 'linux',
    plugins: [greeter],
    emit,
    onOpenUrl: () => () => undefined,
    focus: () => undefined,
  });

const from = (url: string, parent: unknown = null) => ({
  senderFrame: { url, parent } as never,
});

describe('the plugin host', () => {
  it('makes a plugin only on the OSes it lists', () => {
    const make = vi.fn(() => ({}));
    const macOnly = desktopPlugin('MacOnly', make, { os: ['macos'] });
    const on = (os: 'macos' | 'linux') =>
      pluginHost({
        shell,
        carried: {},
        os,
        website,
        holds: (url: string) => url.startsWith('https://notes.example.app/'),
        dataRoot: mkdtempSync(join(tmpdir(), 'desktop-host-')),
        plugins: [macOnly, greeter],
        emit: vi.fn(),
        onOpenUrl: () => () => undefined,
        focus: () => undefined,
      }).names;
    expect(on('linux')).toEqual(['Greeter']);
    expect(make).not.toHaveBeenCalled();
    expect(on('macos')).toEqual(['MacOnly', 'Greeter']);
    expect(make).toHaveBeenCalledOnce();
  });

  it('names the OS as the page knows it', () => {
    expect(desktopOs('darwin')).toBe('macos');
    expect(desktopOs('win32')).toBe('windows');
    expect(desktopOs('linux')).toBe('linux');
  });

  it("answers the site's page, and passes its plugins' events on", async () => {
    const emit = vi.fn();
    const made = host(emit);
    expect(made.names).toEqual(['Greeter']);
    await expect(
      made.call(from('https://notes.example.app/x'), 'Greeter', 'hello', {
        name: 'Ada',
      }),
    ).resolves.toEqual({ ok: true, value: { text: 'Hello, Ada' } });
    expect(emit).toHaveBeenCalledWith('Greeter', 'greeted', 'Ada');
  });

  it("keeps a refusal's code and message", async () => {
    await expect(
      host().call(from('https://notes.example.app/'), 'Greeter', 'hello', {
        name: '',
      }),
    ).resolves.toEqual({ ok: false, code: 'Failed', message: 'No name.' });
  });

  it('refuses another origin, a frame, and a method no plugin has', async () => {
    const made = host();
    for (const event of [
      from('https://evil.example/'),
      from('https://notes.example.app/', {}),
    ])
      await expect(
        made.call(event, 'Greeter', 'hello', { name: 'Ada' }),
      ).resolves.toMatchObject({ ok: false });
    await expect(
      made.call(from('https://notes.example.app/'), 'Greeter', 'toString', {}),
    ).resolves.toMatchObject({ ok: false, code: 'Unimplemented' });
  });

  it('turns any thrown value into an answer', () => {
    expect(answerOf('nope')).toEqual({
      ok: false,
      code: undefined,
      message: 'nope',
    });
  });

  it('runs each plugin onQuit cleanup once when disposed', async () => {
    const cleaned = vi.fn();
    const skipped = vi.fn();
    const cleaner = desktopPlugin('Cleaner', ({ onQuit }) => {
      onQuit(cleaned);
      const stop = onQuit(skipped);
      stop();
      return {};
    });
    const made = pluginHost({
      shell,
      carried: {},
      os: 'macos',
      website,
      holds: (url: string) => url.startsWith('https://notes.example.app/'),
      dataRoot: mkdtempSync(join(tmpdir(), 'desktop-host-')),
      plugins: [cleaner],
      emit: vi.fn(),
      onOpenUrl: () => () => undefined,
      focus: () => undefined,
    });
    await made.dispose();
    await made.dispose();
    expect(cleaned).toHaveBeenCalledOnce();
    expect(skipped).not.toHaveBeenCalled();
  });

  it('restricts granted permissions to an explicit allowlist', () => {
    expect(DEFAULT_PERMISSIONS).toContain('notifications');
    expect(isPermissionAllowed('notifications')).toBe(true);
    expect(isPermissionAllowed('hid')).toBe(false);
    expect(isPermissionAllowed('hid', ['hid'])).toBe(true);
    expect(isPermissionAllowed('notifications', [])).toBe(false);
  });
});

describe("the app's links", () => {
  it('hands on its own scheme, keeping one that came before any listener', () => {
    const links = appLinks('app.example.notes');
    links.fromArgs([
      '/Applications/Notes.app',
      'app.example.notes://signed-in?code=1',
    ]);
    links.open('https://elsewhere.example/');
    const seen: string[] = [];
    const stop = links.listen((url) => seen.push(url));
    links.open('APP.EXAMPLE.NOTES://signed-in?code=2');
    stop();
    links.open('app.example.notes://signed-in?code=3');
    expect(seen).toEqual([
      'app.example.notes://signed-in?code=1',
      'APP.EXAMPLE.NOTES://signed-in?code=2',
    ]);
  });
});
