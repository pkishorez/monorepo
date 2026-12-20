import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DesktopAnswer, DesktopBridge } from '../desktop.ts';
import { DesktopPluginError } from '../desktop.ts';
import { platform } from '../platform.ts';
import { hasNativeVersion, plugin } from '../plugin.ts';

type Page = Record<string, unknown>;
const page = globalThis as unknown as Page;

afterEach(() => {
  delete page['kestackShell'];
  delete page['androidBridge'];
  delete page['webkit'];
});

interface Greeter {
  hello(options: { name: string }): Promise<{ text: string }>;
  addListener(
    event: 'wave',
    listener: (data: unknown) => void,
  ): Promise<{ remove: () => Promise<void> }>;
  removeAllListeners(): Promise<void>;
}

const webGreeter = (): Greeter => ({
  hello: ({ name }) => Promise.resolve({ text: `web says hi to ${name}` }),
  addListener: () => Promise.resolve({ remove: () => Promise.resolve() }),
  removeAllListeners: () => Promise.resolve(),
});

const desktop = (
  plugins: ReadonlyArray<string>,
  answer: (plugin: string, method: string, options: unknown) => DesktopAnswer,
) => {
  const listeners = new Set<{
    plugin: string;
    event: string;
    listener: (data: unknown) => void;
  }>();
  const bridge: DesktopBridge = {
    platform: 'desktop',
    os: 'linux',
    build: 7,
    plugins,
    call: (plugin, method, options) =>
      Promise.resolve(answer(plugin, method, options)),
    on: (plugin, event, listener) => {
      const entry = { plugin, event, listener };
      listeners.add(entry);
      return () => listeners.delete(entry);
    },
  };
  page['kestackShell'] = bridge;
  const emit = (plugin: string, event: string, data: unknown) => {
    for (const entry of listeners)
      if (entry.plugin === plugin && entry.event === event)
        entry.listener(data);
  };
  return { emit, listening: () => listeners.size };
};

describe('platform', () => {
  it('is a browser tab, on the device the browser reports', () => {
    expect(platform()._tag).toBe('Browser');
    const agent = (userAgent: string, maxTouchPoints = 0) => {
      vi.stubGlobal('navigator', { userAgent, maxTouchPoints });
      const here = platform();
      return here._tag === 'Browser' ? here.device : here._tag;
    };
    expect(agent('Mozilla/5.0 (Macintosh; Intel Mac OS X 15_0)')).toBe('mac');
    expect(agent('Mozilla/5.0 (Macintosh; Intel Mac OS X 15_0)', 5)).toBe(
      'iphone',
    );
    expect(agent('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)')).toBe('iphone');
    expect(agent('Mozilla/5.0 (Windows NT 10.0; Win64; x64)')).toBe('windows');
    expect(agent('Mozilla/5.0 (X11; Linux x86_64)')).toBe('linux');
    expect(agent('Mozilla/5.0 (Linux; Android 15; Pixel 9)')).toBe('android');
    expect(agent('Mozilla/5.0 (X11; CrOS x86_64 16000.0.0)')).toBe(
      'chromebook',
    );
    expect(agent('curl/8')).toBe('other');
    vi.unstubAllGlobals();
  });

  it('is a PWA once installed, on the same device', () => {
    vi.stubGlobal('navigator', {
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)',
      standalone: true,
    });
    expect(platform()).toEqual({ _tag: 'Pwa', device: 'iphone' });
    vi.stubGlobal('navigator', {
      userAgent: 'Mozilla/5.0 (Linux; Android 15; Pixel 9)',
    });
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === '(display-mode: standalone)',
    }));
    expect(platform()).toEqual({ _tag: 'Pwa', device: 'android' });
    vi.unstubAllGlobals();
  });

  it('is the desktop app, on the OS it says', () => {
    desktop([], () => ({ ok: true, value: null }));
    expect(platform()).toEqual({ _tag: 'DesktopApp', os: 'linux' });
  });

  it('is the Android or iOS app inside a Capacitor shell', () => {
    page['androidBridge'] = {};
    expect(platform()).toEqual({ _tag: 'AndroidApp' });
    delete page['androidBridge'];
    page['webkit'] = { messageHandlers: { bridge: {} } };
    expect(platform()).toEqual({ _tag: 'IosApp' });
  });
});

describe('plugin', () => {
  it('is the web version in a browser, loaded on first use', async () => {
    const web = vi.fn(() => Promise.resolve(webGreeter()));
    const greeter = plugin<Greeter>('WebGreeter', { web });
    expect(web).not.toHaveBeenCalled();
    await expect(greeter.hello({ name: 'Ada' })).resolves.toEqual({
      text: 'web says hi to Ada',
    });
    expect(web).toHaveBeenCalledOnce();
  });

  it('is made once per name', () => {
    const web = () => Promise.resolve(webGreeter());
    expect(plugin<Greeter>('OnceGreeter', { web })).toBe(
      plugin<Greeter>('OnceGreeter', { web }),
    );
  });

  it("calls the desktop shell's main process when it runs the plugin", async () => {
    const answer = vi.fn(
      (_plugin: string, _method: string, options: unknown) =>
        ({
          ok: true,
          value: {
            text: `desktop says hi to ${(options as { name: string }).name}`,
          },
        }) as const,
    );
    desktop(['DesktopGreeter'], answer);
    const web = vi.fn(() => Promise.resolve(webGreeter()));
    const greeter = plugin<Greeter>('DesktopGreeter', { web });
    await expect(greeter.hello({ name: 'Ada' })).resolves.toEqual({
      text: 'desktop says hi to Ada',
    });
    expect(answer).toHaveBeenCalledWith('DesktopGreeter', 'hello', {
      name: 'Ada',
    });
    expect(web).not.toHaveBeenCalled();
  });

  it("keeps the plugin's code when the main process refuses", async () => {
    desktop(['RefusingGreeter'], () => ({
      ok: false,
      code: 'NotFound',
      message: 'nobody here',
    }));
    const greeter = plugin<Greeter>('RefusingGreeter', {
      web: () => Promise.resolve(webGreeter()),
    });
    const error = await greeter.hello({ name: 'Ada' }).catch((e) => e);
    expect(error).toBeInstanceOf(DesktopPluginError);
    expect(error).toMatchObject({ code: 'NotFound', message: 'nobody here' });
  });

  it('passes events from the main process to listeners, until removed', async () => {
    const shell = desktop(['WavingGreeter'], () => ({ ok: true, value: null }));
    const greeter = plugin<Greeter>('WavingGreeter', {
      web: () => Promise.resolve(webGreeter()),
    });
    const seen: unknown[] = [];
    const handle = await greeter.addListener('wave', (data) => seen.push(data));
    await greeter.addListener('wave', (data) => seen.push(data));
    shell.emit('WavingGreeter', 'wave', 1);
    expect(seen).toEqual([1, 1]);
    await handle.remove();
    shell.emit('WavingGreeter', 'wave', 2);
    expect(seen).toEqual([1, 1, 2]);
    await greeter.removeAllListeners();
    expect(shell.listening()).toBe(0);
  });

  it('is the web version on desktop when the shell does not run the plugin', async () => {
    desktop(['SomethingElse'], () => ({ ok: true, value: null }));
    const greeter = plugin<Greeter>('WebOnlyGreeter', {
      web: () => Promise.resolve(webGreeter()),
    });
    await expect(greeter.hello({ name: 'Ada' })).resolves.toEqual({
      text: 'web says hi to Ada',
    });
  });

  it('is never taken for a promise', async () => {
    desktop(['ThenGreeter'], () => ({ ok: true, value: null }));
    const greeter = plugin<Greeter>('ThenGreeter', {
      web: () => Promise.resolve(webGreeter()),
    });
    await expect(Promise.resolve(greeter)).resolves.toBe(greeter);
  });
});

describe('hasNativeVersion', () => {
  it('is false in a browser, and the shell’s list on desktop', () => {
    expect(hasNativeVersion('Haptics')).toBe(false);
    desktop(['Share'], () => ({ ok: true, value: null }));
    expect(hasNativeVersion('Share')).toBe(true);
    expect(hasNativeVersion('Haptics')).toBe(false);
  });
});
