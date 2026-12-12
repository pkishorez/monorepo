import { Schema } from 'effect';
import { ComputerKind, PluginStatus } from '../shared/index.js';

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

export const BUNDLE_ENTRY = 'index.html';

const BundlePath = Schema.String.check(
  Schema.makeFilter(
    (path: string) =>
      path.length > 0 &&
      path.length <= 1024 &&
      !path.startsWith('/') &&
      !path.includes('\\') &&
      path
        .split('/')
        .every((part) => part !== '' && part !== '.' && part !== '..'),
    { expected: 'a relative path with no empty, . or .. part' },
  ),
);

export const BundleFile = Schema.Struct({
  path: BundlePath,
  sha256: Schema.String.check(Schema.isPattern(/^[0-9a-f]{64}$/)),
  size: Schema.Int.check(Schema.isGreaterThanOrEqualTo(0)),
});
export type BundleFile = typeof BundleFile.Type;

export const Bundle = Schema.Struct({
  name: Schema.String,
  version: Schema.String,
  entry: BundlePath,
  files: Schema.Array(BundleFile),
});
export type Bundle = typeof Bundle.Type;
