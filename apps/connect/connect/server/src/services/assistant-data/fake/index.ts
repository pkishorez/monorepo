import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { Memory } from '@kestack/std-toolkit/memory';
import { connectServerTable } from '../../../db/index.ts';
import { AssistantData, NotKept } from '../contract/index.ts';
import { assistantDataOn } from '../shared/index.ts';
import { Past, writePast } from './past.ts';

const State = Schema.Struct({
  keeps: Schema.Boolean,
  past: Schema.NullOr(Past),
});

const keeping = (keeps: boolean, description: string) =>
  Fake.control(State, Schema.Struct({}).annotate({ description }), (_, state) =>
    SubscriptionRef.update(state, (now) => ({ ...now, keeps })),
  );

export const assistantData = Fake.make({
  name: 'assistantData',
  state: State,
  initial: { keeps: true, past: null },
  controls: {
    StopKeeping: keeping(false, 'Fills the disk, so nothing new is kept.'),
    KeepAgain: keeping(true, 'Frees the disk, so what is new is kept again.'),
    HadChats: Fake.control(
      State,
      Past.annotate({
        title: 'Gives it chats from before',
        description:
          'Gives it chats from before, the newest with that many messages. They are read when Connect starts there.',
      }),
      (past, state) =>
        SubscriptionRef.update(state, (now) => ({ ...now, past })),
    ),
  },
  layer: (state) =>
    Layer.effect(AssistantData)(
      Effect.map(AssistantData, (data) => {
        const orFull = <A>(work: Effect.Effect<A, NotKept>) =>
          Effect.flatMap(SubscriptionRef.get(state), ({ keeps }) =>
            keeps
              ? work
              : Effect.fail(
                  new NotKept({ message: 'The disk of this Computer is full' }),
                ),
          );
        const pastWritten = Effect.flatMap(
          SubscriptionRef.modify(state, (now) => [
            now.past,
            { ...now, past: null },
          ]),
          (past) => (past === null ? Effect.void : writePast(data, past)),
        );
        return {
          ...data,
          chats: Effect.andThen(pastWritten, data.chats),
          keepAgent: (agent) => orFull(data.keepAgent(agent)),
          keepChat: (chat) => orFull(data.keepChat(chat)),
          keepSchedule: (schedule) => orFull(data.keepSchedule(schedule)),
          keepMemory: (memory) => orFull(data.keepMemory(memory)),
          say: (chatId, said, asked) => orFull(data.say(chatId, said, asked)),
        };
      }),
    ).pipe(
      Layer.provide(
        Layer.suspend(() => assistantDataOn(Memory.layer(connectServerTable))),
      ),
    ),
});
