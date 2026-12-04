import { describe, expect, it } from 'vitest';
import {
  type LocalPlugin,
  NOTHING_SAVED,
  router,
} from '../../../logic/shared/index.ts';
import { init, updates } from '../logic/index.ts';
import { releaseOf, screenOf } from '../logic/shared/index.ts';

const NOW = 1_000_000;
const HASH = 'a'.repeat(64);

const ada = (trusted: ReadonlyArray<string> = []) => ({
  id: 'ada',
  name: 'Ada-MacBook',
  version: '0.0.6',
  url: 'https://ada.example',
  key: 'key',
  lastSeen: NOW,
  outdated: false,
  instances: [],
  trusted,
});

const notes = (
  status: { readonly _tag: string; readonly why?: string } | null = {
    _tag: 'Ready',
  },
  ui = { component: true, html: true },
) => ({ name: 'notes', about: 'Notes', hash: HASH, ui, status }) as LocalPlugin;

const hostOf = (
  computer: string | null,
  saved: Partial<typeof NOTHING_SAVED>,
  model: Record<string, unknown> = {},
) =>
  ({
    model: {
      ...init({ plugin: computer === null ? 'todos' : 'notes', computer })
        .model,
      ...model,
    },
    data: {
      saved: {
        value: {
          ...NOTHING_SAVED,
          account: 'you',
          savedAt: NOW,
          ...saved,
        },
      },
    },
    props: { at: '/' },
  }) as unknown as Parameters<typeof screenOf>[0];

const offered = {
  name: 'todos',
  about: 'Todos',
  mcp: true,
  hash: HASH,
  minConnect: '0.0.6',
};

describe('an official Plugin', () => {
  it('waits for the Catalog, then draws its latest Release from Connect Cloud', () => {
    expect(screenOf(hostOf(null, {}))._tag).toBe('Loading');
    const host = hostOf(null, { plugins: [offered] });
    expect(releaseOf(host)).toMatchObject({
      mode: 'component',
      from: { _tag: 'Cloud' },
      hash: HASH,
    });
    expect(screenOf(host)._tag).toBe('Loading');
  });

  it('says so when Connect Cloud no longer offers it', () => {
    expect(
      screenOf(hostOf(null, { plugins: [{ ...offered, name: 'bot' }] }))._tag,
    ).toBe('Missing');
  });
});

describe('a Computer’s own Plugin', () => {
  const on = (
    trusted: ReadonlyArray<string>,
    local = notes(),
    saved: Partial<typeof NOTHING_SAVED> = {},
  ) =>
    hostOf('ada', {
      computers: [ada(trusted)],
      locals: { ada: [local] },
      ...saved,
    });

  it('is drawn in a sandbox from its Computer while it is not trusted', () => {
    expect(releaseOf(on([]))).toMatchObject({
      mode: 'iframe',
      from: { _tag: 'Computer', computer: { id: 'ada', key: 'key' } },
    });
  });

  it('is drawn in the App’s own page once trusted', () => {
    expect(releaseOf(on(['notes']))?.mode).toBe('component');
  });

  it('asks to be trusted when it only has a page for the App', () => {
    expect(
      screenOf(
        on([], notes({ _tag: 'Ready' }, { component: true, html: false })),
      )._tag,
    ).toBe('Untrusted');
  });

  it('waits while its Instance starts, and shows why it failed', () => {
    expect(screenOf(on([], notes({ _tag: 'Starting' })))._tag).toBe('Starting');
    expect(screenOf(on([], notes({ _tag: 'Failed', why: 'No disk' })))).toEqual(
      { _tag: 'Failed', why: 'No disk' },
    );
  });

  it('is away while its Computer cannot be reached', () => {
    expect(screenOf(on([], notes(), { savedAt: NOW + 120_000 }))._tag).toBe(
      'Away',
    );
  });
});

const update = (tag: string) =>
  updates[tag as keyof typeof updates] as (
    ...given: ReadonlyArray<unknown>
  ) => {
    readonly model?: Record<string, unknown>;
    readonly command?: { readonly name: string; readonly args: unknown };
  };

describe('PluginHost’s updates', () => {
  it('moves the App’s URL to the page the Plugin asks for, naming its Computer', () => {
    const host = hostOf('ada', {});
    const moved = update('Moved')(
      { _tag: 'Moved', path: '/n/1', replace: false },
      host,
    );
    expect(moved.command).toMatchObject({
      args: {
        route: router.Plugin({ plugin: 'notes', on: 'ada', at: '/n/1' }),
      },
    });
  });

  it('trusts the Plugin on its Computer only when the User says yes', () => {
    const host = hostOf('ada', { computers: [ada()] }, { asking: true });
    expect(
      update('TrustAnswered')({ _tag: 'TrustAnswered', yes: false }, host),
    ).toEqual({ model: { asking: false } });
    expect(
      update('TrustAnswered')({ _tag: 'TrustAnswered', yes: true }, host)
        .command,
    ).toMatchObject({
      name: 'trust',
      args: { account: 'you', computer: 'ada', plugin: 'notes', trusted: true },
    });
  });

  it('never asks to trust an official Plugin', () => {
    expect(
      update('TrustAsked')({ _tag: 'TrustAsked' }, hostOf(null, {})),
    ).toEqual({});
  });
});
