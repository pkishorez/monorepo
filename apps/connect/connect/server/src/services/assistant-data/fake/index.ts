import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { connectServerTable } from '../../../db/index.ts';
import { AssistantData, NotKept } from '../contract/index.ts';
import { assistantDataOn } from '../shared/index.ts';

const State = Schema.Struct({ keeps: Schema.Boolean });

const keeping = (keeps: boolean, description: string) =>
  Fake.control(State, Schema.Struct({}).annotate({ description }), (_, state) =>
    SubscriptionRef.set(state, { keeps }),
  );

export const assistantData = Fake.make({
  name: 'assistantData',
  state: State,
  initial: { keeps: true },
  controls: {
    StopKeeping: keeping(false, 'Fills the disk, so nothing new is kept.'),
    KeepAgain: keeping(true, 'Frees the disk, so what is new is kept again.'),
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
        return {
          ...data,
          keepAgent: (agent) => orFull(data.keepAgent(agent)),
          keepChat: (chat) => orFull(data.keepChat(chat)),
          keepSchedule: (schedule) => orFull(data.keepSchedule(schedule)),
          keepMemory: (memory) => orFull(data.keepMemory(memory)),
          say: (chatId, said, due) => orFull(data.say(chatId, said, due)),
        };
      }),
    ).pipe(
      Layer.provide(
        Layer.suspend(() =>
          assistantDataOn(Memory.bind(connectServerTable).layer),
        ),
      ),
    ),
});
