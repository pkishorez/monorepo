import { Schema } from 'effect';
import {
  AgentKind,
  AgentStatus,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';

const HomeState = Schema.Struct({
  kind: AgentKind,
  status: AgentStatus,
  left: Schema.Finite,
});

const when = Schema.optional(Schema.String);

const Said = Schema.Struct({
  says: Schema.String,
  atOnce: Schema.optional(Schema.Boolean),
  when,
});

const Thought = Schema.Struct({ thinks: Schema.String, when });

const Ran = Schema.Struct({
  runs: Schema.String,
  prints: Schema.optional(Schema.String),
  isError: Schema.optional(Schema.Boolean),
  when,
});

const UsedApp = Schema.Struct({
  uses: Schema.String,
  args: Schema.optional(Schema.Record(Schema.String, Schema.Json)),
  when,
});

const AskedUser = Schema.Struct({
  asks: Schema.String,
  options: Schema.Array(Schema.String),
  when,
});

const Played = Schema.Struct({ plays: Schema.String, when });

const Broke = Schema.Struct({ fails: Schema.String, when });

export const Part = Schema.Union([
  Said,
  Thought,
  Ran,
  UsedApp,
  AskedUser,
  Played,
  Broke,
]);

export type Part = typeof Part.Type;

export const State = Schema.Struct({
  homes: Schema.Record(Schema.String, HomeState),
  answers: Schema.Array(Schema.Array(Part)),
  handed: Schema.Array(Schema.String),
  checksHeld: Schema.Boolean,
  startsHeld: Schema.Boolean,
  repliesHeld: Schema.Boolean,
  asksFirst: Schema.Boolean,
  codesRefused: Schema.Boolean,
  signInsHeld: Schema.Boolean,
});

export type State = typeof State.Type;
