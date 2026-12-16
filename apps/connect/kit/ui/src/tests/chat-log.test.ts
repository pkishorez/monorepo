import { expect, it } from 'vitest';
import { Duration, Effect, Layer, Stream } from 'effect';
import type { ChatEvent } from '@kestack/connect-plugin-contract/shared';
import { RetryAfter } from '@kestack/replica-toolkit';
import { ReplicaMemory } from '@kestack/replica-toolkit/memory';
import { HostRefused } from '@kestack/connect-host-contract';
import { Plugin as Define } from '@kestack/connect-plugin-contract';
import { fakeHost } from '../services/host/fake/index.ts';
import { Host } from '../services/host/contract/index.ts';
import { ChatLog, ChatRows } from '../shared/index.ts';
import { guestOf, stubHub } from './hub.ts';

const AT = { computer: 'ada', chat: 'c1' };

const said = (text: string): ChatEvent => ({ _tag: 'Prompted', text, at: 0 });

const read = (
  opens: ReadonlyArray<Stream.Stream<ChatEvent, HostRefused>>,
  wanted: ReadonlyArray<string>,
) => {
  let opened = 0;
  const host = Layer.effect(
    Host,
    Effect.map(Host, (real) =>
      Host.of({
        ...real,
        agent: {
          ...real.agent,
          open: () => Stream.suspend(() => opens[opened++] ?? Stream.never),
        },
      }),
    ),
  ).pipe(Layer.provide(fakeHost().layer));
  return ChatLog.effect.stream(AT).pipe(
    Stream.map((result) =>
      result._tag === 'Pending'
        ? []
        : (result.value ?? []).map(({ event }) =>
            event._tag === 'Prompted' ? event.text : event._tag,
          ),
    ),
    Stream.filter((texts) => texts.length === wanted.length),
    Stream.runHead,
    Effect.timeout('5 seconds'),
    Effect.provide(
      ChatRows.layer.pipe(
        Layer.provide(host),
        Layer.provideMerge(ReplicaMemory.layer()),
        Layer.provide(Layer.succeed(RetryAfter, Duration.millis(10))),
      ),
    ),
    Effect.runPromise,
  );
};

it('hears the reply of a Chat whose line dropped, and nothing twice', async () => {
  const dropped = Stream.concat(
    Stream.make(said('one')),
    Stream.fail(new HostRefused({ why: 'The Computer did not answer.' })),
  );
  const whole = Stream.concat(
    Stream.make(said('one'), said('two')),
    Stream.never,
  );
  expect(await read([dropped, whole], ['one', 'two'])).toMatchObject({
    value: ['one', 'two'],
  });
});

it('hears the reply of a Chat whose line ended quietly', async () => {
  const whole = Stream.make(said('one'), said('two'));
  expect(
    await read([Stream.make(said('one')), whole], ['one', 'two']),
  ).toMatchObject({ value: ['one', 'two'] });
});

it('keeps more than ten events in the order they were said', async () => {
  const texts = Array.from({ length: 12 }, (_, at) => `${at}`);
  expect(
    await read([Stream.fromIterable(texts.map(said))], texts),
  ).toMatchObject({ value: texts });
});

it('skips an event it does not know, as one a newer Computer may send', async () => {
  const newer = { _tag: 'Reacted', emoji: '+1', at: 0 } as unknown as ChatEvent;
  const hub = stubHub({
    storage: 'ephemeral',
    definition: Define.define({
      name: 'notes',
      title: 'Notes',
      about: 'Notes kept on each Computer.',
      minCli: '0.0.0',
      actions: [],
    }),
    handlers: {},
    chat: { ChatOpen: () => Stream.make(said('one'), newer, said('two')) },
  });
  const heard = await Effect.runPromise(
    Effect.scoped(
      Effect.flatMap(guestOf(hub), (host) =>
        Stream.runCollect(host.agent.open(AT)),
      ),
    ),
  );
  expect(heard).toEqual([said('one'), said('two')]);
});
