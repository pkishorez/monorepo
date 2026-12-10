import { Schema } from 'effect';
import { ComputerKind } from '../shared/index.js';

export const SESSION_PATH = '/connect/computers';

export const TIDY_PATH = '/connect/tidy';

export const ABOUT_QUERY = 'about';

export const DoorComputer = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  online: Schema.Boolean,
  kind: Schema.optionalKey(Schema.NullOr(ComputerKind)),
  version: Schema.optionalKey(Schema.NullOr(Schema.String)),
});
export type DoorComputer = typeof DoorComputer.Type;

export const UI_VERSION_HEADER = 'x-connect-version';

export const UI_LOADED_ATTRIBUTE = 'data-connect-ui';

export const UI_UPDATE_ATTRIBUTE = 'data-connect-update';

export const UiUpdate = Schema.Literals([
  'offline',
  'unknown',
  'current',
  'stuck',
  'reloaded',
]);
export type UiUpdate = typeof UiUpdate.Type;

export const FrameInsets = Schema.Struct({
  _tag: Schema.Literal('FrameInsets'),
  top: Schema.Finite,
  right: Schema.Finite,
  bottom: Schema.Finite,
  left: Schema.Finite,
});
export type FrameInsets = typeof FrameInsets.Type;

export const FrameInsetsAsked = Schema.Struct({
  _tag: Schema.Literal('FrameInsetsAsked'),
});
export type FrameInsetsAsked = typeof FrameInsetsAsked.Type;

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
