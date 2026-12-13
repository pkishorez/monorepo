import { Effect, Layer, Stream, SubscriptionRef } from 'effect';
import { afterEach, expect, it, vi } from 'vitest';
import {
  HostRpc,
  noAgents,
  HostRefused,
  type HostState,
  noPhone,
  type SharedLink,
  type Touch,
  zeroInsets,
} from '@kestack/connect-protocol/frame';
import { server as portServer } from '@kestack/rpc-toolkit/rpc/message-port';
import { fakeHost, Files, Host, Plugin, Transports } from '../ui/index.ts';
import { framedHost, standaloneHost } from '../ui/services/host/real/index.ts';

afterEach(() => {
  if ('vibrate' in navigator)
    Reflect.deleteProperty(navigator as unknown as object, 'vibrate');
});

const makeHub = (initial: HostState) => {
  const state = Effect.runSync(SubscriptionRef.make(initial));
  const felt: Array<Touch> = [];
  const fills: Array<boolean> = [];
  const taken: Array<string> = [];
  let readyCount = 0;
  const handlers = HostRpc.toLayer({
    ...noAgents('no agents here'),
    Watch: () => SubscriptionRef.changes(state),
    Ready: () =>
      Effect.sync(() => {
        readyCount += 1;
      }),
    SetFills: ({ fills: value }) => Effect.sync(() => void fills.push(value)),
    Feel: ({ touch }) => Effect.sync(() => void felt.push(touch)),
    Notify: () => Effect.void,
    Download: () => Effect.fail(new HostRefused({ why: 'none' })),
    ReadDownload: () => Effect.fail(new HostRefused({ why: 'none' })),
    RemoveDownload: () => Effect.void,
    CheckForUpdate: () => Effect.void,
    UpdateNow: () => Effect.void,
    OpenSettings: () => Effect.void,
    Fetch: () => Stream.fail(new HostRefused({ why: 'none' })),
    TakeLink: ({ id }) =>
      Effect.andThen(
        Effect.sync(() => void taken.push(id)),
        SubscriptionRef.update(state, (now) => ({
          ...now,
          links: now.links.filter((link) => link.id !== id),
        })),
      ),
  });
  return {
    state,
    felt,
    fills,
    taken,
    readied: () => readyCount,
    handlers,
  };
};

it('talks to the Hub over one MessagePort for state, ready, fills, haptics and shared links', async () => {
  const link1: SharedLink = { id: 'l1', url: 'https://a.test', at: 1 };
  const link2: SharedLink = { id: 'l2', url: 'https://b.test', at: 2 };
  const hub = makeHub({
    insets: { top: 44, right: 0, bottom: 34, left: 0 },
    offers: { feel: true, notify: true, download: false, links: true },
    downloads: [],
    links: [link1],
  });
  const channel = new MessageChannel();

  const received = await Effect.scoped(
    Effect.gen(function* () {
      yield* Layer.build(
        portServer(HostRpc, channel.port2).pipe(Layer.provide(hub.handlers)),
      );
      const host = yield* Host;
      const [first] = yield* host.state.pipe(Stream.take(1), Stream.runCollect);
      yield* host.ready;
      yield* host.setFills(true);
      yield* host.feel('snap');
      expect(navigator.vibrate(8)).toBe(true);
      yield* Effect.promise(() =>
        vi.waitFor(() => expect(hub.felt).toEqual(['snap', 'tap'])),
      );
      yield* SubscriptionRef.update(hub.state, (now) => ({
        ...now,
        links: [...now.links, link2],
      }));
      const links = yield* host.links.pipe(Stream.take(2), Stream.runCollect);
      yield* host.takeLink(link1.id);
      return { first, links: [...links] };
    }).pipe(Effect.provide(framedHost(channel.port1))),
  ).pipe(Effect.runPromise);

  expect(received.first?.insets).toEqual({
    top: 44,
    right: 0,
    bottom: 34,
    left: 0,
  });
  expect(received.links).toEqual([link1, link2]);
  expect(hub.readied()).toBe(1);
  expect(hub.fills).toEqual([true]);
  expect(hub.taken).toEqual(['l1']);
  channel.port1.close();
  channel.port2.close();
});

it('is silent on a page opened standalone outside the Hub', async () => {
  let readied = false;
  const result = await Effect.gen(function* () {
    const host = yield* Host;
    yield* host.ready;
    yield* host.feel('success');
    const offers = yield* host.offers;
    const [first] = yield* host.state.pipe(Stream.take(1), Stream.runCollect);
    const links = yield* Stream.runCollect(host.links);
    return { offers, first, links: [...links] };
  }).pipe(
    Effect.provide(standaloneHost(() => void (readied = true))),
    Effect.runPromise,
  );
  expect(readied).toBe(true);
  expect(result.offers).toEqual(noPhone);
  expect(result.first?.insets).toEqual(zeroInsets);
  expect(result.links).toEqual([]);
});

it('gives an App a fake host and kept files in memory through Plugin.layer', async () => {
  const fake = fakeHost();
  const layer = Plugin.layer({
    transport: Transports.fake({
      computers: [],
      protocol: () => Layer.effectContext(Effect.die('no Computer')),
    }),
    host: fake.layer,
  });
  await Effect.runPromise(
    Effect.gen(function* () {
      const host = yield* Host;
      yield* host.feel('snap');
      yield* fake.host.share('https://shared.test');
      const [link] = yield* host.links.pipe(Stream.take(1), Stream.runCollect);
      yield* host.takeLink(link!.id);
      const at = (yield* Files).at('c1');
      yield* at.keep({ key: 'k', title: 'K', path: 'k.mp4' });
      const kept = yield* at.kept.pipe(
        Stream.filter((list) => list.some((each) => each._tag === 'Kept')),
        Stream.runHead,
      );
      expect(kept._tag).toBe('Some');
      expect((yield* at.get('k')).size).toBeGreaterThan(0);
    }).pipe(Effect.provide(layer as Layer.Layer<Host | Files>)),
  );
  expect(fake.host.felt).toEqual(['snap']);
  expect(fake.host.taken).toEqual(['fake-link-1']);
});
