import { Schema } from 'effect';
import { ComputerKind } from '../shared/index.js';

export const SESSION_PATH = '/connect/computers';

export const TIDY_PATH = '/connect/tidy';

export const DoorComputer = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  online: Schema.Boolean,
  kind: Schema.optionalKey(Schema.NullOr(ComputerKind)),
});
export type DoorComputer = typeof DoorComputer.Type;

export const UI_VERSION_HEADER = 'x-connect-version';

export const DoorSession = Schema.Struct({
  account: Schema.String,
  computers: Schema.Array(DoorComputer),
  ui: Schema.optionalKey(Schema.NullOr(Schema.String)),
});
export type DoorSession = typeof DoorSession.Type;

export const Tidy = Schema.Union([
  Schema.TaggedStruct('Accounts', { keep: Schema.Array(Schema.String) }),
  Schema.TaggedStruct('Computers', {
    account: Schema.String,
    keep: Schema.Array(Schema.String),
  }),
]);
export type Tidy = typeof Tidy.Type;

export const TidyAnswer = Schema.Union([
  Schema.TaggedStruct('TidyReady', {}),
  Schema.TaggedStruct('Tidied', {}),
  Schema.TaggedStruct('TidyFailed', { why: Schema.String }),
]);
export type TidyAnswer = typeof TidyAnswer.Type;
