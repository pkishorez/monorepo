import { Effect, Fiber, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import type {
  LiveStatusEndOptions,
  LiveStatusEntry,
  LiveStatusInput,
  LiveStatusPlugin,
  RawSupport,
} from '../../contract/index.ts';
import {
  foldGroups,
  formatBodySummary,
  normalizeEntry,
  parseDeepLinkPath,
} from '../../shared/index.ts';
import { bridge } from '../bridge.ts';
import { LiveStatusWeb } from '../browser/index.ts';

const fakePlugin = (
  support: RawSupport,
): LiveStatusPlugin & { readonly themes: string[] } => {
  const entries = new Map<string, LiveStatusEntry>();
  const listeners = new Set<(event: { entries: LiveStatusEntry[] }) => void>();
  let currentSupport = support;
  const themes: string[] = [];
  const emit = () => {
    const list = [...entries.values()].sort(
      (a, b) => b.updatedAt - a.updatedAt,
    );
    for (const listener of listeners) listener({ entries: list });
  };
  return {
    themes,
    support: async () => currentSupport,
    requestPermission: async () => {
      currentSupport = { ...currentSupport, permission: 'granted' };
      return currentSupport;
    },
    setTheme: async (theme) => {
      themes.push(theme.name);
    },
    upsert: async (input: LiveStatusInput) => {
      const entry = normalizeEntry(input);
      entries.set(entry.id, entry);
      emit();
      return entry;
    },
    end: async (options: LiveStatusEndOptions) => {
      entries.delete(options.id);
      emit();
    },
    list: async () => ({
      entries: [...entries.values()].sort((a, b) => b.updatedAt - a.updatedAt),
    }),
    addListener: async (event, listener) => {
      if (event === 'change') {
        const changeListener = listener as (event: {
          entries: LiveStatusEntry[];
        }) => void;
        listeners.add(changeListener);
        return { remove: async () => void listeners.delete(changeListener) };
      }
      return { remove: async () => {} };
    },
  };
};

describe('@kestack/plugin-live-status', () => {
  it('maps platform support including iOS fallback and Android permission prompt', async () => {
    const iosLive = bridge(
      fakePlugin({ surface: 'live-activity', permission: 'granted' }),
      { shell: 'ios', os: 'ios' },
    );
    expect(await Effect.runPromise(iosLive.support)).toEqual({
      _tag: 'Live',
      via: 'LiveActivity',
    });

    const iosOld = bridge(
      fakePlugin({
        surface: 'local-notification',
        permission: 'granted',
        fallbackReason: 'IosTooOld',
      }),
      { shell: 'ios', os: 'ios' },
    );
    expect(await Effect.runPromise(iosOld.support)).toEqual({
      _tag: 'Fallback',
      via: 'LocalNotification',
      reason: 'IosTooOld',
    });

    const androidPrompt = bridge(
      fakePlugin({ surface: 'android-live-update', permission: 'prompt' }),
      { shell: 'android', os: 'android' },
    );
    const before = await Effect.runPromise(androidPrompt.support);
    expect(before._tag).toBe('NeedsPermission');
    if (before._tag === 'NeedsPermission') {
      const after = await Effect.runPromise(before.request);
      expect(after).toEqual({ _tag: 'Live', via: 'AndroidLiveUpdate' });
    }
  });

  it('upserts, streams changes, and ends entries in the web implementation', async () => {
    const service = bridge(new LiveStatusWeb(), { shell: 'web', os: 'macos' });
    expect(await Effect.runPromise(service.support)).toEqual({
      _tag: 'Live',
      via: 'InApp',
    });

    const seen: ReadonlyArray<LiveStatusEntry>[] = [];
    const fiber = Effect.runFork(
      service.changes.pipe(
        Stream.take(2),
        Stream.runForEach((entries) =>
          Effect.sync(() => void seen.push(entries)),
        ),
      ),
    );

    await Effect.runPromise(
      service.upsert({
        id: 'dl:1',
        group: 'downloads',
        title: 'Lesson 1',
        state: 'active',
        body: { kind: 'progress', current: 50, total: 100, unit: 'percent' },
      }),
    );
    expect(await Effect.runPromise(service.list)).toHaveLength(1);

    await Effect.runPromise(service.end({ id: 'dl:1' }));
    await Effect.runPromise(Fiber.join(fiber));

    expect(seen).toHaveLength(2);
    expect(seen[0]?.[0]?.id).toBe('dl:1');
    expect(seen[1]).toEqual([]);
  });

  it('folds grouped entries into a single summary list while preserving standalone entries', () => {
    const a = normalizeEntry(
      {
        id: 'dl:1',
        group: 'downloads',
        title: 'Film A',
        state: 'active',
        body: {
          kind: 'progress',
          current: 5 * 1024 * 1024,
          total: 10 * 1024 * 1024,
          unit: 'bytes',
        },
      },
      100,
    );
    const b = normalizeEntry(
      {
        id: 'dl:2',
        group: 'downloads',
        title: 'Film B',
        state: 'active',
        body: {
          kind: 'progress',
          current: 2 * 1024 * 1024,
          total: 10 * 1024 * 1024,
          unit: 'bytes',
        },
      },
      200,
    );
    const threads = normalizeEntry(
      {
        id: 'threads',
        title: 'Agent Threads',
        state: 'active',
        body: { kind: 'status', badge: '3 active', lines: ['1 waiting'] },
      },
      300,
    );

    const folded = foldGroups([a, b, threads]);
    expect(folded).toHaveLength(2);
    expect(folded[0]?.id).toBe('threads');
    expect(folded[1]?.id).toBe('group:downloads');
    expect(folded[1]?.body.kind).toBe('list');
    if (folded[1]?.body.kind === 'list') {
      expect(folded[1].body.items).toHaveLength(2);
      expect(folded[1].body.items[0]?.label).toBe('Film A');
    }
    expect(formatBodySummary(a)).toBe('5.0 MB / 10.0 MB');
  });

  it('forwards theme updates to the platform plugin', async () => {
    const raw = fakePlugin({ surface: 'live-activity', permission: 'granted' });
    const service = bridge(raw, { shell: 'ios', os: 'ios' });
    await Effect.runPromise(service.setTheme('paper'));
    await Effect.runPromise(service.setTheme('forest'));
    expect(raw.themes).toEqual(['paper', 'forest']);
  });

  it('parses internal deep links while ignoring auth and external URLs', () => {
    expect(parseDeepLinkPath('/downloads')).toBe('/downloads');
    expect(parseDeepLinkPath('/live-status?tab=try#top')).toBe(
      '/live-status?tab=try#top',
    );
    expect(parseDeepLinkPath('app.kishore.hybrid://open/downloads')).toBe(
      '/downloads',
    );
    expect(parseDeepLinkPath('app.kishore.connect://open/sync?run=1#now')).toBe(
      '/sync?run=1#now',
    );
    expect(
      parseDeepLinkPath('app.kishore.hybrid://signed-in?code=abc'),
    ).toBeNull();
    expect(parseDeepLinkPath('//evil.example/phish')).toBeNull();
    expect(parseDeepLinkPath('https://evil.example/downloads')).toBeNull();
  });
});
