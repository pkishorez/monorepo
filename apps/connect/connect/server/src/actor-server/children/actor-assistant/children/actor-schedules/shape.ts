import { Schema } from 'effect';
import {
  ScheduleChange,
  ScheduleSeen,
  When,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { Actor } from '@kestack/kabuki';
import { AssistantData } from '../../../../../services/assistant-data/contract/index.ts';

const Id = Schema.String.annotate({ examples: ['todos', 'videos'] });
const Turn = Schema.Finite.annotate({ examples: [1, 2] });
const At = Schema.Finite.annotate({ examples: [1, 5] });

const Schedule = Schema.Struct({
  scheduleId: Id,
  list: Schema.Literal('all'),
  chatId: Schema.String,
  what: Schema.String,
  when: When,
  isOn: Schema.Boolean,
  nextAt: Schema.NullOr(At),
  addedAt: At,
  removedAt: Schema.NullOr(At),
});

const Keeping = Schema.Struct({
  turn: Schema.Finite,
  before: Schema.NullOr(Schedule),
});

const Refused = Schema.TaggedStruct('Refused', { why: Schema.String });

const OneSchedule = { scheduleId: Schema.String };

const OfChat = {
  chatId: Schema.String,
  what: Schema.String,
  when: When,
};

const Change = Schema.Struct({
  what: Schema.optionalKey(Schema.String),
  ...ScheduleChange.fields,
});

export const SchedulesShape = Actor.define('Schedules', {
  description:
    'What the chats on this Computer do by themselves, and when: hands each run to its chat once its time has come, also when the Computer was asleep then',
  requires: [AssistantData],
  props: {
    chats: Schema.NullOr(
      Schema.Array(
        Schema.Struct({
          chatId: Schema.String,
          isRemoved: Schema.Boolean,
          prompts: Schema.Array(Schema.String),
          begun: Schema.NullOr(Schema.String),
        }),
      ),
    ),
  },
  model: {
    schedules: Schema.Array(Schedule),
    keeping: Schema.Record(Schema.String, Keeping),
    refused: Schema.Record(Schema.String, Schema.String),
    turn: Schema.Finite,
  },
  state: { Recovering: {}, Ready: {} },
  message: {
    Recovered: { schedules: Schema.Array(Schedule) },
    AddAsked: { schedule: Schedule },
    ChangeAsked: { scheduleId: Id, change: Change, at: At },
    RemoveAsked: { scheduleId: Id, at: At },
    RestoreAsked: { scheduleId: Id },
    CameDue: { scheduleId: Id, due: At, at: At },
    HandedOver: { scheduleId: Id, chatId: Schema.String, due: At, at: At },
    Kept: { scheduleId: Id, turn: Turn },
    NotKept: { scheduleId: Id, turn: Turn, why: Schema.String },
  },
  emits: {
    RunDue: {
      chatId: Schema.String,
      runId: Schema.String,
      what: Schema.String,
      due: Schema.Finite,
      at: Schema.Finite,
    },
    RunsDropped: { chatId: Schema.String, scheduleId: Schema.String },
  },
  operations: {
    schedules: { args: {}, stream: Schema.Array(ScheduleSeen) },
    list: {
      args: {},
      result: Schema.Array(ScheduleSeen),
      error: Refused,
    },
    add: { args: OfChat, result: ScheduleSeen, error: Refused },
    change: {
      args: { ...OneSchedule, change: Change },
      result: ScheduleSeen,
      error: Refused,
    },
    remove: {
      args: OneSchedule,
      result: Schema.NullOr(ScheduleSeen),
      error: Refused,
    },
    restore: { args: OneSchedule, result: Schema.Void, error: Refused },
  },
});

export type Schedule = typeof Schedule.Type;
