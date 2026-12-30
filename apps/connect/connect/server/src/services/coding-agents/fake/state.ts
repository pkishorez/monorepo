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

export const State = Schema.Struct({
  homes: Schema.Record(Schema.String, HomeState),
  checksHeld: Schema.Boolean,
  startsHeld: Schema.Boolean,
  repliesHeld: Schema.Boolean,
  asksFirst: Schema.Boolean,
  codesRefused: Schema.Boolean,
  signInsHeld: Schema.Boolean,
});

export type State = typeof State.Type;
