import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const openExternal = vi.fn((_url: string) => Promise.resolve());
vi.mock('electron', () => ({
  app: { getVersion: () => '2.1.0' },
  shell: { openExternal },
}));

const { default: plugin, SIGN_IN_TIMEOUT } = await import('../desktop.ts');

const shell = {
  id: 'app.example.notes',
  name: 'Notes',
  url: 'https://notes.example.app',
  desktop: { build: 1, minBuild: 1 },
};

const make = () => {
  const listeners = new Set<(url: string) => void>();
  const focus = vi.fn();
  const methods = plugin.make({
    shell,
    carried: {},
    website: {
      url: 'app://app.example.notes/',
      builtIn: '/unused',
      serve: () => undefined,
    },
    dataDir: '/unused',
    emit: () => undefined,
    onOpenUrl: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    onQuit: () => () => undefined,
    focus,
  });
  const openUrl = (url: string) => {
    for (const listener of listeners) listener(url);
  };
  return { methods, openUrl, focus, listening: () => listeners.size };
};

beforeEach(() => openExternal.mockClear());
afterEach(() => vi.useRealTimers());

describe('the desktop sign-in window', () => {
  it('names the app by its id, its name and its version', async () => {
    await expect(make().methods.app()).resolves.toEqual({
      scheme: 'app.example.notes',
      name: 'Notes',
      version: '2.1.0',
    });
  });

  it('opens the system browser and ends on the URL the app is opened with', async () => {
    const { methods, openUrl, focus, listening } = make();
    const opened = methods.open({
      url: 'https://auth.example.app/native/start',
      scheme: 'app.example.notes',
    });
    expect(openExternal).toHaveBeenCalledWith(
      'https://auth.example.app/native/start',
    );
    openUrl('app.example.notes://signed-in?code=abc');
    await expect(opened).resolves.toEqual({
      url: 'app.example.notes://signed-in?code=abc',
    });
    expect(focus).toHaveBeenCalledOnce();
    expect(listening()).toBe(0);
  });

  it('fails for a scheme the shell is not opened on', async () => {
    await expect(
      make().methods.open({ url: 'https://x', scheme: 'app.other' }),
    ).rejects.toMatchObject({ code: 'Failed' });
    expect(openExternal).not.toHaveBeenCalled();
  });

  it('cancels a sign-in left unfinished when the next starts', async () => {
    const { methods, openUrl } = make();
    const first = methods.open({
      url: 'https://a',
      scheme: 'app.example.notes',
    });
    const second = methods.open({
      url: 'https://b',
      scheme: 'app.example.notes',
    });
    await expect(first).rejects.toMatchObject({ code: 'Cancelled' });
    openUrl('app.example.notes://signed-in?code=b');
    await expect(second).resolves.toEqual({
      url: 'app.example.notes://signed-in?code=b',
    });
  });

  it('cancels a sign-in after the timeout', async () => {
    vi.useFakeTimers();
    const { methods } = make();
    const opened = methods.open({
      url: 'https://a',
      scheme: 'app.example.notes',
    });
    vi.advanceTimersByTime(SIGN_IN_TIMEOUT);
    await expect(opened).rejects.toMatchObject({ code: 'Cancelled' });
  });
});
