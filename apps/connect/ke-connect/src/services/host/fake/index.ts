import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import {
  Directory,
  PluginSelf,
} from '../../../server/rpc/host/contract/index.js';
import { Host } from '../contract/index.js';

const Answering = Schema.Struct({
  socket: Schema.String,
  self: PluginSelf,
  directory: Schema.NullOr(Directory),
});

export const HostState = Schema.Struct({
  answering: Schema.Array(Answering),
});

const without = (now: HostState, socket: string) =>
  now.answering.filter((each) => each.socket !== socket);

export const host = Fake.make({
  name: 'host',
  state: HostState,
  initial: { answering: [] },
  controls: {},
  layer: (state) =>
    Layer.succeed(
      Host,
      Host.of({
        answer: (socket, answers) =>
          Effect.gen(function* () {
            const self = yield* answers.self;
            yield* Effect.acquireRelease(
              SubscriptionRef.update(state, (now) => ({
                answering: [
                  ...without(now, socket),
                  { socket, self, directory: null },
                ],
              })),
              () =>
                SubscriptionRef.update(state, (now) => ({
                  answering: without(now, socket),
                })),
            );
            yield* answers.directory.pipe(
              Stream.runForEach((directory) =>
                SubscriptionRef.update(state, (now) => ({
                  answering: now.answering.map((each) =>
                    each.socket === socket ? { ...each, directory } : each,
                  ),
                })),
              ),
              Effect.forkScoped,
            );
          }),
      }),
    ),
});

export type HostState = typeof HostState.Type;
