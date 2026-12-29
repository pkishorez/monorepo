import { Clock, Effect, Schedule, Stream } from 'effect';
import { LONGEST_MEMORY } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type { OperationsOf, SelfOf } from '@kestack/kabuki/types';
import { AssistantData } from '../../../../../services/assistant-data/contract/index.ts';
import { keepKey } from '../../../../shared/index.ts';
import type { MemoriesShape } from './shape.ts';
import {
  liveMemories,
  sameMemory,
  seenMemories,
  seenMemory,
} from './shared/index.ts';

type Self = SelfOf<typeof MemoriesShape>;

const AGAIN_LATER = Schedule.spaced('5 seconds');

const refuse = (why: string) => Effect.fail({ _tag: 'Refused', why } as const);

export const recover = (self: Self) =>
  Effect.gen(function* () {
    const data = yield* AssistantData;
    const stored = yield* data.memories.pipe(
      Effect.tapError(({ message }) => Effect.logWarning(message)),
      Effect.retry({ schedule: AGAIN_LATER }),
      Effect.orDie,
    );
    yield* Effect.forEach(
      stored.filter(({ removedAt }) => removedAt !== null),
      ({ memoryId }) =>
        Effect.catch(data.forgetMemory(memoryId), ({ message }) =>
          Effect.logWarning(message),
        ),
    );
    yield* self.send({ _tag: 'Recovered', memories: liveMemories(stored) });
  });

export const keep = (self: Self, key: string) =>
  Effect.gen(function* () {
    const { model } = yield* self.get;
    const memory = model.memories.find(({ memoryId }) => {
      const keeping = model.keeping[memoryId];
      return keeping !== undefined && keepKey(memoryId, keeping) === key;
    });
    if (memory === undefined) return;
    const { memoryId } = memory;
    const turn = model.keeping[memoryId]?.turn ?? 0;
    yield* (yield* AssistantData).keepMemory(memory).pipe(
      Effect.andThen(self.send({ _tag: 'Kept', memoryId, turn })),
      Effect.catchTag('NotKept', ({ message }) =>
        self.send({ _tag: 'NotKept', memoryId, turn, why: message }),
      ),
      Effect.catchCause((cause) =>
        self.send({ _tag: 'NotKept', memoryId, turn, why: String(cause) }),
      ),
    );
  });

const ready = (self: Self) => self.until(({ state }) => state._tag === 'Ready');

const known = (self: Self, memoryId: string) =>
  Effect.gen(function* () {
    const { model } = yield* ready(self);
    return (
      model.memories.find((one) => one.memoryId === memoryId) ??
      (yield* refuse('This is forgotten already.'))
    );
  });

const onceKept = (self: Self, memoryId: string) =>
  Effect.gen(function* () {
    const { model } = yield* self.until(
      ({ model }) => model.keeping[memoryId] === undefined,
    );
    const why = model.refused[memoryId];
    if (why !== undefined) return yield* refuse(why);
  });

const sentence = (text: string) => {
  const said = text.trim();
  if (said === '') return refuse('There is nothing to remember.');
  return said.length > LONGEST_MEMORY
    ? refuse(
        `This is too long to remember. Say it in ${LONGEST_MEMORY} letters.`,
      )
    : Effect.succeed(said);
};

export const operations = {
  memories: (self) =>
    Stream.unwrap(Effect.map(self.changes, Stream.fromQueue)).pipe(
      Stream.filter(({ state }) => state._tag === 'Ready'),
      Stream.map(({ model }) => seenMemories(model)),
      Stream.changesWith(
        (before, after) => JSON.stringify(before) === JSON.stringify(after),
      ),
      Stream.toQueue({ capacity: 'unbounded' }),
    ),
  remember: (self, { memoryId, text }) =>
    Effect.gen(function* () {
      yield* ready(self);
      const memory = {
        memoryId,
        list: 'all',
        text: yield* sentence(text),
        addedAt: yield* Clock.currentTimeMillis,
        removedAt: null,
      } as const;
      yield* self.send({ _tag: 'RememberAsked', memory });
      const { model } = yield* self.get;
      const added = sameMemory(model.memories, memory.text) ?? memory;
      yield* onceKept(self, added.memoryId);
      return seenMemory(added);
    }),
  change: (self, { memoryId, text }) =>
    Effect.gen(function* () {
      yield* known(self, memoryId);
      yield* self.send({
        _tag: 'ChangeAsked',
        memoryId,
        text: yield* sentence(text),
      });
      yield* onceKept(self, memoryId);
    }),
  forget: (self, { memoryId }) =>
    Effect.gen(function* () {
      const memory = yield* known(self, memoryId);
      yield* self.send({
        _tag: 'ForgetAsked',
        memoryId,
        at: yield* Clock.currentTimeMillis,
      });
      yield* onceKept(self, memoryId);
      return seenMemory(memory);
    }),
  restore: (self, { memoryId }) =>
    Effect.gen(function* () {
      yield* known(self, memoryId);
      yield* self.send({ _tag: 'RestoreAsked', memoryId });
      yield* onceKept(self, memoryId);
    }),
} satisfies OperationsOf<typeof MemoriesShape>;
