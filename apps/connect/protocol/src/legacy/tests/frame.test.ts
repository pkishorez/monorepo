import { Effect, Schema, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import {
  DownloadPiece,
  FRAME_CONNECT,
  FRAME_FAILED,
  FetchAsked,
  FetchPart,
  FrameBoot,
  HostRefused,
  HostRpc,
  HostState,
  isDoorPath,
  isLocalPage,
  noAgents,
  noPhone,
  zeroInsets,
} from '../../frame/index.js';
import type { HostPage } from '../../frame/index.js';
import type { PageAt } from '../../forward/index.js';

describe('what the Hub and a framed app say to each other', () => {
  it('reads the two boot messages', () => {
    for (const boot of [
      { _tag: FRAME_CONNECT },
      { _tag: FRAME_FAILED, why: 'no bundle' },
    ])
      expect(Schema.decodeUnknownSync(FrameBoot)(boot)).toEqual(boot);
    expect(() =>
      Schema.decodeUnknownSync(FrameBoot)({ _tag: 'FrameOpening' }),
    ).toThrow();
  });

  it('reads HostState and binary download pieces', () => {
    const state = {
      insets: zeroInsets,
      offers: noPhone,
      downloads: [
        {
          id: 'c1:talk',
          state: 'done' as const,
          received: 12,
          total: 12,
          error: null,
        },
      ],
      links: [{ id: 'l1', url: 'https://a', at: 1 }],
    };
    expect(Schema.decodeUnknownSync(HostState)(state)).toEqual(state);

    const piece = Schema.decodeUnknownSync(DownloadPiece)({
      bytes: new Uint8Array([1, 2, 3]),
      eof: true,
    });
    expect(piece.bytes).toEqual(new Uint8Array([1, 2, 3]));
    expect(piece.eof).toBe(true);
  });

  it('reads a state with the page and how it calls its door, and one without', () => {
    const page: HostPage = { stage: null, plugin: 'todos', zone: 'k.app' };
    const same: PageAt = page;
    const base = {
      insets: zeroInsets,
      offers: noPhone,
      downloads: [],
      links: [],
    };
    expect(
      Schema.decodeUnknownSync(HostState)({
        ...base,
        page: same,
        calls: 'relay',
      }),
    ).toEqual({ ...base, page, calls: 'relay' });
    expect(Schema.decodeUnknownSync(HostState)(base)).toEqual(base);
    expect(() =>
      Schema.decodeUnknownSync(HostState)({ ...base, calls: 'tunnel' }),
    ).toThrow();
  });

  it('relays only paths on the page’s own door', () => {
    for (const path of [
      '/c/abc/rpc',
      '/c/abc/files/a%20b.mp4',
      '/connect/computers',
      '/connect/link?x=1',
    ])
      expect(isDoorPath(path)).toBe(true);
    for (const path of [
      'https://evil.test/c/x',
      '//evil.test/c/x',
      '/c//x',
      '/c/../connect',
      '/c/%2e%2e/x',
      '/c/a%2fb',
      '/api/hub',
      '/',
      'c/x',
    ])
      expect(isDoorPath(path)).toBe(false);
  });

  it('reads one relayed request and the parts of its answer', () => {
    const asked = {
      method: 'POST',
      path: '/c/abc/live',
      headers: { 'content-type': 'application/json' },
      body: new Uint8Array([1]),
    };
    expect(Schema.decodeUnknownSync(FetchAsked)(asked)).toEqual(asked);
    expect(() =>
      Schema.decodeUnknownSync(FetchAsked)({ ...asked, method: 'post' }),
    ).toThrow();
    expect(
      Schema.decodeUnknownSync(FetchPart)({
        _tag: 'Head',
        status: 206,
        headers: { 'content-range': 'bytes 0-1/2' },
      }),
    ).toEqual({
      _tag: 'Head',
      status: 206,
      headers: { 'content-range': 'bytes 0-1/2' },
    });
    expect(() =>
      Schema.decodeUnknownSync(FetchPart)({
        _tag: 'Head',
        status: 101,
        headers: {},
      }),
    ).toThrow();
  });

  it('knows a page the phone serves from its own files', () => {
    expect(isLocalPage('kestack-page://todos/index.html')).toBe(true);
    expect(isLocalPage('https://todos.kestack-page.invalid/')).toBe(true);
    expect(isLocalPage('https://todos-plugin.k.app/')).toBe(false);
    expect(isLocalPage('http://todos.kestack-page.invalid/')).toBe(false);
    expect(isLocalPage('not a url')).toBe(false);
  });

  it('defines the single one-way HostRpc group', () => {
    expect([...HostRpc.requests.keys()]).toEqual([
      'Watch',
      'Ready',
      'SetFills',
      'Feel',
      'Notify',
      'Download',
      'ReadDownload',
      'RemoveDownload',
      'TakeLink',
      'Fetch',
      'CheckForUpdate',
      'UpdateNow',
      'OpenSettings',
      'AgentChoices',
      'AgentChats',
      'AgentStart',
      'AgentSend',
      'AgentOpen',
      'AgentRespond',
      'AgentCancel',
      'AgentNotes',
    ]);
    expect(new HostRefused({ why: 'no phone' })._tag).toBe('HostRefused');
  });

  it('refuses every agent call, with why, where a Hub has no agents yet', async () => {
    const away = noAgents('Agents are not here yet');
    expect(Object.keys(away)).toEqual(
      [...HostRpc.requests.keys()].filter((name) => name.startsWith('Agent')),
    );
    expect(await Effect.runPromise(Effect.flip(away.AgentChoices()))).toEqual(
      new HostRefused({ why: 'Agents are not here yet' }),
    );
    expect(
      await Effect.runPromise(Effect.flip(Stream.runDrain(away.AgentOpen()))),
    ).toEqual(new HostRefused({ why: 'Agents are not here yet' }));
  });
});
