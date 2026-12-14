import { Schema } from 'effect';
import {
  ComputerKind,
  PluginStatus,
} from '@kestack/connect-plugin-contract/shared';

export const SESSION_PATH = '/connect/computers';

export const ABOUT_QUERY = 'about';

export const DoorComputer = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  online: Schema.Boolean,
  kind: Schema.optionalKey(Schema.NullOr(ComputerKind)),
  version: Schema.optionalKey(Schema.NullOr(Schema.String)),
  status: Schema.optionalKey(Schema.NullOr(PluginStatus)),
});
export type DoorComputer = typeof DoorComputer.Type;

export const UI_VERSION_HEADER = 'x-connect-version';

export const UI_LOADED_ATTRIBUTE = 'data-connect-ui';

export const UI_UPDATE_ATTRIBUTE = 'data-connect-update';

export const UI_SERVED_ATTRIBUTE = 'data-connect-served';

export const UiUpdate = Schema.Literals([
  'offline',
  'unknown',
  'current',
  'stuck',
  'reloaded',
]);
export type UiUpdate = typeof UiUpdate.Type;

export const DoorRelease = Schema.Struct({
  version: Schema.String,
  note: Schema.String,
  builtAt: Schema.NullOr(Schema.Finite),
});
export type DoorRelease = typeof DoorRelease.Type;

export const DoorSession = Schema.Struct({
  account: Schema.String,
  computers: Schema.Array(DoorComputer),
  ui: Schema.optionalKey(Schema.NullOr(Schema.String)),
  release: Schema.optionalKey(Schema.NullOr(DoorRelease)),
});
export type DoorSession = typeof DoorSession.Type;

export const BUNDLE_PATH = '/connect/bundle.json';

export const LINK_PATH = '/connect/link';

export const FILE_LINK_PREFIX = '/connect/file/';
