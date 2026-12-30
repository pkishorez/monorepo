import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startAfresh } from '../page.ts';

const RESET = { cache: 'numbers', key: '/reset', number: 2 };

const never = () => new Promise<never>(() => {});

const device = ({ onDevice = null as number | null } = {}) => {
  const databases = new Set(['chats']);
  const files = new Set(['connect']);
  const saved = new Map<string, string | null>([['old version', null]]);
  if (onDevice !== null) saved.set('numbers', String(onDevice));
  const settings = { clear: vi.fn() };
  const unregister = vi.fn(async () => true);
  const reload = vi.fn();
  const body = { textContent: '' };
  const open = vi.fn(async (name: string) => ({
    put: async (_: string, number: Response) =>
      void saved.set(name, await number.text()),
  }));
  let turn = Promise.resolve();
  vi.stubGlobal('indexedDB', {
    databases: async () => [...databases].map((name) => ({ name })),
    deleteDatabase: (name: string) => {
      const asked = { onsuccess: () => {} };
      databases.delete(name);
      queueMicrotask(() => asked.onsuccess());
      return asked;
    },
  });
  vi.stubGlobal('caches', {
    keys: async () => [...saved.keys()],
    delete: async (name: string) => saved.delete(name),
    match: async () => {
      const number = saved.get('numbers');
      return number == null ? undefined : new Response(number);
    },
    open,
  });
  vi.stubGlobal('navigator', {
    storage: {
      getDirectory: async () => ({
        keys: async function* () {
          yield* files;
        },
        removeEntry: async (name: string) => void files.delete(name),
      }),
    },
    serviceWorker: { getRegistrations: async () => [{ unregister }] },
    locks: {
      request: (_: string, work: () => Promise<void>) => {
        const mine = turn.then(work);
        turn = mine.catch(() => {});
        return mine;
      },
    },
  });
  vi.stubGlobal('localStorage', settings);
  vi.stubGlobal('sessionStorage', settings);
  vi.stubGlobal('location', { reload });
  vi.stubGlobal('document', { body });
  return {
    left: () => ({
      databases: [...databases],
      files: [...files],
      saved: [...saved],
    }),
    unregister,
    reload,
    body,
    open,
  };
};

const start = () => startAfresh(RESET, 5_000, 'stuck');

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('starting afresh', () => {
  it('clears everything, keeps the new number, and opens the app again', async () => {
    const here = device({ onDevice: 1 });
    await start();
    expect(here.left()).toEqual({
      databases: [],
      files: [],
      saved: [['numbers', '2']],
    });
    expect(here.unregister).toHaveBeenCalledOnce();
    expect(here.reload).toHaveBeenCalledOnce();
  });

  it('clears once, however many tabs are open', async () => {
    const here = device();
    await Promise.all([start(), start(), start()]);
    expect(here.unregister).toHaveBeenCalledOnce();
    expect(here.reload).toHaveBeenCalledTimes(3);
  });

  it('opens the app again when the browser never answers', async () => {
    const here = device();
    here.unregister.mockImplementation(never);
    const done = start();
    await vi.advanceTimersByTimeAsync(5_000);
    await done;
    expect(here.reload).toHaveBeenCalledOnce();
  });

  it('says so, and never goes round in circles, when it cannot keep the number', async () => {
    const here = device();
    here.open.mockRejectedValue(new Error('no storage'));
    await start();
    expect(here.reload).not.toHaveBeenCalled();
    expect(here.body.textContent).toBe('stuck');
  });
});
