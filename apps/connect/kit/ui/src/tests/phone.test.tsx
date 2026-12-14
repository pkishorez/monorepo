import { Effect, type Layer, Schema, Stream } from 'effect';
import { afterEach, expect, it, vi } from 'vitest';
import { Action, Plugin as Define } from '@kestack/connect-plugin-contract';
import { fakeHost, Files, Host, Plugin, Transports } from '../index.ts';
import { guestOf, stubHub } from './hub.ts';

afterEach(() => {
  if ('vibrate' in navigator)
    Reflect.deleteProperty(navigator as unknown as object, 'vibrate');
});

const Nothing = Define.define({
  name: 'nothing',
  title: 'Nothing',
  about: 'A Plugin with one action.',
  minCli: '0.0.0',
  actions: [Action.query('ping', { for: 'rpc', output: Schema.String })],
});

it('talks to the Hub over one MessagePort for the page, drawing, haptics and shared links', async () => {
  const hub = stubHub({
    storage: 'ephemeral',
    definition: Nothing,
    handlers: { ping: () => Effect.succeed('pong') },
  });
  const received = await Effect.scoped(
    Effect.gen(function* () {
      const host = yield* guestOf(hub);
      const [first] = yield* host.page.pipe(Stream.take(1), Stream.runCollect);
      yield* host.ready;
      yield* host.setFills(true);
      yield* host.feel('snap');
      expect(navigator.vibrate(8)).toBe(true);
      yield* Effect.promise(() =>
        vi.waitFor(() => expect(hub.seen.felt).toEqual(['snap', 'tap'])),
      );
      yield* hub.share({ id: 'l1', url: 'https://a.test', at: 1 });
      yield* hub.share({ id: 'l2', url: 'https://b.test', at: 2 });
      const links = yield* host.links.pipe(Stream.take(2), Stream.runCollect);
      yield* host.takeLink('l1');
      return { first, links: [...links].map(({ id }) => id) };
    }),
  ).pipe(Effect.runPromise);

  expect(received.first?.insets).toEqual({
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  });
  expect(received.links).toEqual(['l1', 'l2']);
  expect(hub.seen.drawn).toBe(1);
  expect(hub.seen.immersive).toEqual([true]);
  expect(hub.seen.taken).toEqual(['l1']);
});

it('gives an App a fake host and kept files in memory through Plugin.layer', async () => {
  const fake = fakeHost();
  const layer = Plugin.layer({
    transport: Transports.fake({ computers: [] }),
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
