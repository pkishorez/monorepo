import { Effect, Layer, Stream } from 'effect';
import { afterEach, expect, it, vi } from 'vitest';
import { Files, Phone, Plugin, Transports } from '../ui/index.ts';
import { buzzHere, lineTo } from '../ui/shared/index.ts';
import { fakePhone, phoneOver } from '../ui/phone/phone.ts';

const HUB = 'https://connect.kishore.test';

const hubWindow = () => ({ postMessage: vi.fn() });

const answer = (hub: object, data: unknown, origin = HUB) =>
  window.dispatchEvent(
    new MessageEvent('message', {
      data,
      origin,
      source: hub as unknown as Window,
    }),
  );

afterEach(() => vi.useRealTimers());

it('asks the Hub with an id and takes only the Hub’s answer to that id', async () => {
  const hub = hubWindow();
  const line = lineTo(hub as unknown as Window, HUB);
  const asked = line.ask({ _tag: 'Feel', touch: 'tap' });
  const [message, origin] = hub.postMessage.mock.calls[0]!;
  expect(origin).toBe(HUB);
  expect(message).toMatchObject({
    _tag: 'PhoneAsked',
    ask: { _tag: 'Feel', touch: 'tap' },
  });
  answer(window, {
    _tag: 'PhoneAnswered',
    id: message.id,
    answer: { _tag: 'Done' },
  });
  answer(
    hub,
    {
      _tag: 'PhoneAnswered',
      id: message.id,
      answer: { _tag: 'Refused', why: 'x' },
    },
    'https://evil.test',
  );
  answer(hub, {
    _tag: 'PhoneAnswered',
    id: message.id,
    answer: { _tag: 'Done' },
  });
  expect(await asked).toEqual({ _tag: 'Done' });
});

it('means no phone when the Hub does not answer in time, as an older Hub or a browser', async () => {
  vi.useFakeTimers();
  const hub = hubWindow();
  const phone = phoneOver(lineTo(hub as unknown as Window, HUB));
  const offers = Effect.runPromise(phone.offers);
  await vi.advanceTimersByTimeAsync(5_000);
  expect(await offers).toEqual({
    feel: false,
    notify: false,
    download: false,
    links: false,
  });
  await Effect.runPromise(phone.feel('tap'));
  expect(hub.postMessage).toHaveBeenCalledTimes(1);
});

it('lets a page vibrate through the Hub where its browser can’t, as on iOS', async () => {
  const hub = hubWindow();
  buzzHere(lineTo(hub as unknown as Window, HUB));
  expect(navigator.vibrate(8)).toBe(true);
  const [hello] = hub.postMessage.mock.calls[0]!;
  answer(hub, {
    _tag: 'PhoneAnswered',
    id: hello.id,
    answer: {
      _tag: 'Phone',
      offers: { feel: true, notify: false, download: false, links: false },
    },
  });
  await vi.waitFor(() =>
    expect(hub.postMessage.mock.calls[1]?.[0].ask).toEqual({
      _tag: 'Feel',
      touch: 'tap',
    }),
  );
  Reflect.deleteProperty(navigator, 'vibrate');
});

it('is silent on a page opened outside the Hub', async () => {
  const phone = phoneOver(null);
  await Effect.runPromise(phone.feel('success'));
  expect(
    await Effect.runPromise(Stream.runCollect(phone.links)).then((all) => [
      ...all,
    ]),
  ).toEqual([]);
});

it('gives shared links waiting at the Hub, then new ones, each once', async () => {
  const hub = hubWindow();
  const phone = phoneOver(lineTo(hub as unknown as Window, HUB));
  const links = Effect.runPromise(
    phone.links.pipe(Stream.take(2), Stream.runCollect),
  );
  await vi.waitFor(() => expect(hub.postMessage).toHaveBeenCalledTimes(1));
  const hello = hub.postMessage.mock.calls[0]![0];
  answer(hub, {
    _tag: 'PhoneAnswered',
    id: hello.id,
    answer: {
      _tag: 'Phone',
      offers: { feel: true, notify: true, download: true, links: true },
    },
  });
  await vi.waitFor(() => expect(hub.postMessage).toHaveBeenCalledTimes(2));
  const waiting = hub.postMessage.mock.calls[1]![0];
  expect(waiting.ask).toEqual({ _tag: 'Links' });
  const link = { id: 'l1', url: 'https://a.test', at: 1 };
  answer(hub, { _tag: 'PhoneTold', news: { _tag: 'LinkShared', link } });
  answer(hub, {
    _tag: 'PhoneAnswered',
    id: waiting.id,
    answer: { _tag: 'Links', links: [link] },
  });
  const next = { id: 'l2', url: 'https://b.test', at: 2 };
  answer(hub, { _tag: 'PhoneTold', news: { _tag: 'LinkShared', link: next } });
  expect([...(await links)]).toEqual([link, next]);
});

it('gives an App a fake phone and kept files in memory through Plugin.layer', async () => {
  const fake = fakePhone();
  const layer = Plugin.layer({
    transport: Transports.fake({
      computers: [],
      protocol: () => Layer.effectContext(Effect.die('no Computer')),
    }),
    phone: fake.layer,
  });
  await Effect.runPromise(
    Effect.gen(function* () {
      const phone = yield* Phone;
      yield* phone.feel('snap');
      yield* fake.phone.share('https://shared.test');
      const [link] = yield* phone.links.pipe(Stream.take(1), Stream.runCollect);
      yield* phone.took(link!.id);
      const at = (yield* Files).at('c1');
      yield* at.keep({ key: 'k', title: 'K', path: 'k.mp4' });
      const kept = yield* at.kept.pipe(
        Stream.filter((list) => list.some((each) => each._tag === 'Kept')),
        Stream.runHead,
      );
      expect(kept._tag).toBe('Some');
      expect((yield* at.get('k')).size).toBeGreaterThan(0);
    }).pipe(Effect.provide(layer as Layer.Layer<Phone | Files>)),
  );
  expect(fake.phone.felt).toEqual(['snap']);
  expect(fake.phone.taken).toEqual(['fake-link-1']);
});
