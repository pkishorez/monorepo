import { Effect, Layer, Schema, Stream } from 'effect';
import { RpcClient } from 'effect/rpc';
import { describe, expect, it } from 'vitest';
import { client, server } from '@kestack/rpc-toolkit/rpc/message-port';
import {
  CallAsked,
  CallsRpc,
  ChatRpc,
  ComputersRpc,
  ComputersState,
  DownloadPiece,
  FileAsked,
  FilePart,
  FilesRpc,
  FRAME_CONNECT,
  FRAME_FAILED,
  FrameBoot,
  HostRefused,
  HostRpc,
  isLocalPage,
  LifecycleRpc,
  noChat,
  noPhoneState,
  PageState,
  PhoneRpc,
  PhoneState,
  TidyAsked,
  zeroInsets,
} from '../index.js';
import { across, run } from './port.js';

const GROUPS = [
  ComputersRpc,
  CallsRpc,
  FilesRpc,
  PhoneRpc,
  ChatRpc,
  LifecycleRpc,
] as const;

const roundTrip = <S extends Schema.Codec<unknown, unknown>>(
  schema: S,
  value: S['Type'],
) => {
  const json = Schema.toCodecJson(schema);
  const sent = JSON.parse(
    JSON.stringify(Schema.encodeUnknownSync(json)(value)),
  ) as unknown;
  expect(Schema.decodeUnknownSync(json)(sent)).toEqual(value);
};

describe('the one Host contract', () => {
  it('is its small groups put together, each call named once', () => {
    const names = GROUPS.flatMap((group) => [...group.requests.keys()]);
    expect(new Set(names).size).toBe(names.length);
    expect([...HostRpc.requests.keys()]).toEqual(names);
  });

  it('is served over one port from one Layer per group', () =>
    run(
      Effect.gen(function* () {
        const rpc = yield* across(
          HostRpc,
          Layer.mergeAll(
            ComputersRpc.toLayer({
              Computers: () =>
                Stream.make({
                  account: 'ada',
                  storage: 'persistent' as const,
                  computers: [],
                }),
            }),
            CallsRpc.toLayer({
              Call: ({ input }) => Effect.succeed(input ?? null),
              Stream: () => Stream.empty,
              Restart: () => Effect.void,
            }),
            FilesRpc.toLayer({
              ReadFile: () => Stream.empty,
              FileLink: () => Effect.fail(new HostRefused({ why: 'no' })),
            }),
            PhoneRpc.toLayer({
              Phone: () => Stream.make(noPhoneState),
              Feel: () => Effect.void,
              Notify: () => Effect.void,
              Download: () => Effect.void,
              ReadDownload: () =>
                Effect.succeed({ bytes: new Uint8Array(), eof: true }),
              RemoveDownload: () => Effect.void,
              TakeLink: () => Effect.void,
              OpenLink: () => Effect.void,
              SaveFile: () => Effect.void,
            }),
            ChatRpc.toLayer(noChat('none')),
            LifecycleRpc.toLayer({
              Page: () => Stream.empty,
              Drawn: () => Effect.void,
              SetImmersive: () => Effect.void,
              OpenSettings: () => Effect.void,
              CheckForUpdate: () => Effect.void,
              UpdateNow: () => Effect.void,
              Tidy: () => Stream.empty,
              Tidied: () => Effect.void,
            }),
          ),
        );
        expect(yield* rpc.Computers().pipe(Stream.runCollect)).toEqual([
          { account: 'ada', storage: 'persistent', computers: [] },
        ]);
        expect(
          yield* rpc.Call({ computer: 'c1', action: 'echo', input: [1] }),
        ).toEqual([1]);
        expect(yield* Effect.flip(rpc.ChatChoices())).toEqual(
          new HostRefused({ why: 'none' }),
        );
        yield* rpc.Drawn();
      }),
    ));
});

describe('the handshake, one message from the page', () => {
  it('hands the Hub one end of the page’s own channel, and the Hub serves the Host on it', () =>
    run(
      Effect.gen(function* () {
        const parent = new MessageChannel();
        const { port1: page, port2: handed } = new MessageChannel();
        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            for (const port of [parent.port1, parent.port2, page, handed])
              port.close();
          }),
        );
        const heard = yield* Effect.promise(
          () =>
            new Promise<MessageEvent>((resolve) => {
              parent.port2.onmessage = resolve;
              parent.port1.postMessage({ _tag: FRAME_CONNECT }, [handed]);
            }),
        );
        const boot = Schema.decodeUnknownSync(FrameBoot)(heard.data);
        expect(boot).toEqual({ _tag: FRAME_CONNECT });
        expect(heard.ports).toHaveLength(1);
        yield* Layer.build(
          server(CallsRpc, heard.ports[0]!).pipe(
            Layer.provide(
              CallsRpc.toLayer({
                Call: ({ computer }) => Effect.succeed(computer),
                Stream: () => Stream.empty,
                Restart: () => Effect.void,
              }),
            ),
          ) as Layer.Layer<never>,
        );
        const context = yield* Layer.build(client(CallsRpc, page));
        const rpc = yield* RpcClient.make(CallsRpc).pipe(
          Effect.provideContext(context),
        );
        expect(yield* rpc.Call({ computer: 'c1', action: 'list' })).toBe('c1');
      }),
    ));
});

describe('what the Hub and a framed page send each other, as JSON', () => {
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

  it('keeps every state and call through JSON', () => {
    roundTrip(ComputersState, {
      account: 'ada',
      storage: 'ephemeral',
      computers: [
        {
          id: 'c1',
          name: 'Ada',
          online: false,
          kind: null,
          version: null,
          status: { _tag: 'Failed', why: 'crashed' },
        },
      ],
    });
    roundTrip(PhoneState, {
      ...noPhoneState,
      downloads: [
        { id: 'd1', state: 'done', received: 2, total: 2, error: null },
      ],
      links: [{ id: 'l1', url: 'https://a', at: 1 }],
    });
    roundTrip(PageState, {
      insets: zeroInsets,
      screen: zeroInsets,
      theme: 'light',
      version: null,
      installed: {
        version: 'v1',
        installedAt: 1,
        newer: 'v2',
        busy: 'checking',
        failed: null,
      },
    });
    roundTrip(CallAsked, {
      computer: 'c1',
      action: 'add',
      input: { at: '2026-01-01', tags: ['a'], done: false, n: null },
    });
    roundTrip(FileAsked, { computer: 'c1', path: 'a/b c.mp4' });
    roundTrip(FilePart, { _tag: 'Bytes', bytes: new Uint8Array([0, 255]) });
    roundTrip(DownloadPiece, { bytes: new Uint8Array([1]), eof: true });
    roundTrip(TidyAsked, {
      id: 't1',
      plan: { _tag: 'Computers', account: 'ada', keep: [] },
    });
  });

  it('refuses a file path that leaves the Plugin’s Files', () => {
    for (const path of ['../x', 'a//b', '/abs', 'a/./b', ''])
      expect(() =>
        Schema.decodeUnknownSync(FileAsked)({ computer: 'c1', path }),
      ).toThrow();
  });

  it('knows a page the phone serves from its own files', () => {
    expect(
      isLocalPage('kestack-page://todos.kestack-page.invalid/index.html'),
    ).toBe(true);
    expect(isLocalPage('https://todos.kestack-page.invalid/')).toBe(true);
    expect(isLocalPage('https://connect.k.app/')).toBe(false);
    expect(isLocalPage('http://todos.kestack-page.invalid/')).toBe(false);
    expect(isLocalPage('not a url')).toBe(false);
  });
});
