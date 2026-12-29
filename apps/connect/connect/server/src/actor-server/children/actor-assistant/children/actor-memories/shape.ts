import { Schema } from 'effect';
import { MemorySeen } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { Actor } from '@kestack/kabuki';
import { AssistantData } from '../../../../../services/assistant-data/contract/index.ts';

const Id = Schema.String.annotate({ examples: ['short', 'metric'] });
const Turn = Schema.Finite.annotate({ examples: [1, 2] });
const At = Schema.Finite.annotate({ examples: [1, 5] });

const Memory = Schema.Struct({
  memoryId: Id,
  list: Schema.Literal('all'),
  text: Schema.String,
  addedAt: At,
  removedAt: Schema.NullOr(At),
});

const Keeping = Schema.Struct({
  turn: Schema.Finite,
  before: Schema.NullOr(Memory),
});

const Refused = Schema.TaggedStruct('Refused', { why: Schema.String });

const OneMemory = { memoryId: Schema.String };

export const MemoriesShape = Actor.define('Memories', {
  description:
    'What the User wants every chat on this Computer to know, until they have it forgotten',
  requires: [AssistantData],
  model: {
    memories: Schema.Array(Memory),
    keeping: Schema.Record(Schema.String, Keeping),
    refused: Schema.Record(Schema.String, Schema.String),
    turn: Schema.Finite,
  },
  state: { Recovering: {}, Ready: {} },
  message: {
    Recovered: { memories: Schema.Array(Memory) },
    RememberAsked: { memory: Memory },
    ChangeAsked: { memoryId: Id, text: Schema.String },
    ForgetAsked: { memoryId: Id, at: At },
    RestoreAsked: { memoryId: Id },
    Kept: { memoryId: Id, turn: Turn },
    NotKept: { memoryId: Id, turn: Turn, why: Schema.String },
  },
  operations: {
    memories: { args: {}, stream: Schema.Array(MemorySeen) },
    remember: { args: MemorySeen.fields, result: MemorySeen, error: Refused },
    change: { args: MemorySeen.fields, result: Schema.Void, error: Refused },
    forget: { args: OneMemory, result: MemorySeen, error: Refused },
    restore: { args: OneMemory, result: Schema.Void, error: Refused },
  },
});

export type Memory = typeof Memory.Type;
