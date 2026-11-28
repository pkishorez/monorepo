import { Effect, Schema, Stream } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { clientOf, computersOf } from '@kestack/connect/plugin';
import type { Entity } from '@kestack/std-toolkit/core';
import { oldToNew, Replica } from '@kestack/std-toolkit/replica';
import { BotPlugin } from '../../../server/rpc/contract/index.ts';
import { Message, Session } from '../../../server/rpc/bot/contract/index.ts';
import { BotReplica } from './shared/index.ts';
import type { BotShape } from './shared/index.ts';

type Wire = Entity<unknown>;

const decodeSession = Schema.decodeUnknownEffect(Session.entity);
const encodeSession = Schema.encodeEffect(Session.entity);
const decodeMessage = Schema.decodeUnknownEffect(Message.entity);
const encodeMessage = Schema.encodeEffect(Message.entity);

const sessionsOn = ({ key, after }: { key: string; after: Wire | null }) =>
  Stream.unwrap(
    Effect.gen(function* () {
      const bot = yield* clientOf(BotPlugin, key);
      const cursor = after === null ? null : yield* decodeSession(after);
      return bot
        .Sessions({ '>': cursor })
        .pipe(
          Stream.mapEffect((batch) =>
            Effect.forEach(batch, (each) => encodeSession(each)),
          ),
        );
    }),
  );

const messagesOn =
  (session: string) =>
  ({ key, after }: { key: string; after: Wire | null }) =>
    Stream.unwrap(
      Effect.gen(function* () {
        const bot = yield* clientOf(BotPlugin, key);
        const cursor = after === null ? null : yield* decodeMessage(after);
        return bot
          .Messages({ session, '>': cursor })
          .pipe(
            Stream.mapEffect((batch) =>
              Effect.forEach(batch, (each) => encodeMessage(each)),
            ),
          );
      }),
    );

const reachable = ({ key }: { key: string }) =>
  Stream.unwrap(
    Effect.map(computersOf(BotPlugin), (computers) =>
      computers.pipe(
        Stream.map((now) =>
          now.some((each) => each.id === key && each.reachable),
        ),
        Stream.changes,
      ),
    ),
  );

export const BotReplicaLive = Replica.build(BotReplica, {
  gcTime: '30 seconds',
  gate: reachable,
  collections: {
    sessions: { strategy: oldToNew({ subscribe: sessionsOn }) },
    messages: {
      windows: {
        session: (session) => oldToNew({ subscribe: messagesOn(session) }),
      },
    },
  },
});

export const workers: WorkersOf<typeof BotShape> = {
  computers: {
    run: (self) =>
      Effect.flatMap(computersOf(BotPlugin), (computers) =>
        Stream.runForEach(computers, (now) =>
          self.send({
            _tag: 'ComputersChanged',
            computers: now.map(({ id, name, status, reachable }) => ({
              id,
              name,
              status,
              reachable,
            })),
          }),
        ),
      ),
  },
};
