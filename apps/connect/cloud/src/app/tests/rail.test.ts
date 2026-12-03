import { describe, expect, it } from 'vitest';
import {
  addPageOf,
  currentOf,
  landingOf,
  railOf,
  router,
  unusedPluginOf,
} from '../logic/shared/index.ts';

const page = (route: object) =>
  route as unknown as Parameters<typeof currentOf>[0];

const instance = (plugin: string, name: string) => ({
  plugin,
  name,
  runner: 'process',
  running: true,
  hash: '',
  status: { _tag: 'Ready' },
});

const deviceWith = (
  computers: ReadonlyArray<{
    readonly id: string;
    readonly name: string;
    readonly instances: ReadonlyArray<ReturnType<typeof instance>>;
  }> | null,
  {
    page,
    online = true,
    adding = null,
  }: {
    readonly page?: object;
    readonly online?: boolean;
    readonly adding?: {
      readonly plugin: string;
      readonly computer: string;
    } | null;
  } = {},
) =>
  ({
    model: {
      who: { id: 'ada', name: 'Ada', email: 'ada@example.com' },
      signedIn: ['ada'],
      heard: true,
      opened: 0,
    },
    state: { _tag: 'SignedIn', adding, addFailed: null },
    data: {
      computers:
        computers === null
          ? { status: 'initial', value: { _tag: 'Pending' } }
          : {
              status: 'ready',
              value: { _tag: 'Success', value: computers, at: 0, stale: false },
            },
      plugins: {
        value: {
          _tag: 'Success',
          value: [{ name: 'video', about: 'Cuts videos.' }],
        },
      },
      online: { value: online },
    },
    props: { route: { page, notFound: null } },
  }) as unknown as Parameters<typeof railOf>[0];

const ADA = {
  id: 'ada',
  name: 'Ada-MacBook',
  instances: [instance('bot', 'default'), instance('code', 'default')],
};

describe('which rail entry the route is in', () => {
  it('is Computers for Computers, a Computer and an Instance’s Status Page', () => {
    expect(currentOf(page(router.Computers()))).toBe('computers');
    expect(currentOf(page(router.Computer({ id: 'ada' })))).toBe('computers');
    expect(
      currentOf(
        page(router.Status({ id: 'ada', plugin: 'todos', instance: 'work' })),
      ),
    ).toBe('computers');
  });

  it('is Settings for any of its sections', () => {
    expect(currentOf(page(router.Settings({ section: 'appearance' })))).toBe(
      'settings',
    );
  });

  it('is the Plugin for its root and every page under it', () => {
    expect(currentOf({ _tag: 'Plugin', plugin: 'bot' })).toBe('bot');
    expect(currentOf({ _tag: 'Plugin', plugin: 'todos' })).toBe('todos');
    expect(currentOf({ _tag: 'Plugin', plugin: 'notes', on: 'ada' })).toBe(
      'ada/notes',
    );
  });

  it('is Computers where the route names nothing', () => {
    expect(currentOf(undefined)).toBe('computers');
    expect(currentOf({ _tag: 'nothing-like-this' })).toBe('computers');
  });
});

describe('the rail’s Plugins', () => {
  it('dims each Plugin no Computer runs', () => {
    expect(
      railOf(deviceWith([ADA])).plugins.map(({ plugin, used }) => [
        plugin,
        used,
      ]),
    ).toEqual([
      ['todos', false],
      ['bot', true],
      ['video', false],
      ['code', true],
    ]);
  });

  it('dims none until the Computers are known', () => {
    expect(railOf(deviceWith(null)).plugins.every(({ used }) => used)).toBe(
      true,
    );
  });

  it('lists the Computers alone in their panel', () => {
    expect(railOf(deviceWith([ADA])).computers).toMatchObject({
      _tag: 'Listed',
      computers: [{ id: 'ada', name: 'Ada-MacBook', failed: false }],
    });
  });
});

describe('where the App lands', () => {
  it('is the first Plugin in use, in the rail’s order', () => {
    expect(landingOf(deviceWith([ADA]))).toEqual({
      _tag: 'Plugin',
      plugin: 'bot',
    });
  });

  it('is Computers when no Plugin runs anywhere', () => {
    expect(landingOf(deviceWith([]))).toEqual({ _tag: 'Computers' });
  });

  it('is Computers when Connect Cloud can’t be reached and nothing is saved', () => {
    const device = deviceWith(null) as unknown as {
      readonly data: { readonly computers: object };
    };
    const failed = {
      ...device,
      data: {
        ...device.data,
        computers: {
          status: 'ready',
          value: { _tag: 'Failure', error: { message: 'Unreachable.' } },
        },
      },
    } as unknown as Parameters<typeof landingOf>[0];
    expect(landingOf(failed)).toEqual({ _tag: 'Computers' });
  });

  it('waits while the Computers load, but not offline with nothing saved', () => {
    expect(landingOf(deviceWith(null))).toBeNull();
    expect(landingOf(deviceWith(null, { online: false }))).toEqual({
      _tag: 'Computers',
    });
  });
});

describe('a Plugin no Computer runs', () => {
  it('is the one the route opens, and only once the Computers are known', () => {
    expect(
      unusedPluginOf(
        deviceWith([ADA], { page: { _tag: 'Plugin', plugin: 'video' } }),
      ),
    ).toBe('video');
    expect(
      unusedPluginOf(
        deviceWith([ADA], { page: { _tag: 'Plugin', plugin: 'bot' } }),
      ),
    ).toBeNull();
    expect(
      unusedPluginOf(
        deviceWith(null, { page: { _tag: 'Plugin', plugin: 'video' } }),
      ),
    ).toBeNull();
  });

  it('says why adding failed only on the page of the Plugin it was', () => {
    const device = deviceWith([ADA]) as unknown as {
      readonly state: object;
    };
    const failed = {
      ...device,
      state: {
        _tag: 'SignedIn',
        adding: null,
        addFailed: { plugin: 'video', reason: 'Offline.' },
      },
    } as unknown as Parameters<typeof addPageOf>[0];
    expect(addPageOf(failed, 'video').failed).toBe('Offline.');
    expect(addPageOf(failed, 'todos').failed).toBeNull();
  });

  it('offers each Computer to add it to, saying what it is about', () => {
    const page = addPageOf(
      deviceWith([ADA], { adding: { plugin: 'video', computer: 'ada' } }),
      'video',
    );
    expect(page).toMatchObject({
      title: 'Video',
      about: 'Cuts videos.',
      busy: true,
      computers: [{ id: 'ada', name: 'Ada-MacBook', adding: true }],
    });
  });
});
