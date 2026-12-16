import { Schema } from 'effect';
import {
  type OfficialApp,
  PluginHash,
  Permissions,
  PluginName,
  type PluginSource,
} from '@kestack/connect-plugin-contract/shared';

const Line = Schema.String.check(Schema.isMaxLength(2000));

export const ReleaseFrom = Schema.Union([
  Schema.Struct({
    _tag: Schema.Literal('Archive'),
    url: Schema.NonEmptyString.check(Schema.isMaxLength(2048)),
    hash: PluginHash,
  }),
  Schema.Struct({
    _tag: Schema.Literal('Folder'),
    path: Schema.NonEmptyString.check(Schema.isMaxLength(1024)),
  }),
]);
export type ReleaseFrom = typeof ReleaseFrom.Type;

export const Release = Schema.Struct({
  name: PluginName,
  title: Schema.String.check(Schema.isMaxLength(200)),
  about: Line,
  note: Line,
  builtAt: Schema.NullOr(Schema.Finite),
  from: ReleaseFrom,
  permissions: Schema.optionalKey(Permissions),
  actions: Schema.optionalKey(Schema.Int),
});
export type Release = typeof Release.Type;

export const ReleaseList = Schema.Array(Release);
export type ReleaseList = typeof ReleaseList.Type;

export const ReleaseListJson = Schema.fromJsonString(ReleaseList);

export const RELEASE_VERSION_LENGTH = 12;

export const releaseVersion = (hash: string) =>
  hash.slice(0, RELEASE_VERSION_LENGTH);

export const releaseAssetOf = (name: string, hash: string) =>
  `${name}-${releaseVersion(hash)}.tgz`;

export const releaseTagOf = (name: string, hash: string) =>
  `${name}@${releaseVersion(hash)}`;

export const officialAppOf = (release: Release): OfficialApp => ({
  name: release.name,
  title: release.title,
  about: release.about,
  note: release.note,
  builtAt: release.builtAt,
  version:
    release.from._tag === 'Archive' ? releaseVersion(release.from.hash) : null,
  ...(release.permissions === undefined
    ? {}
    : { permissions: release.permissions }),
});

export const releaseOf = (list: ReleaseList, name: string): Release | null =>
  list.find((release) => release.name === name) ?? null;

export const sourceOfRelease = (release: Release): PluginSource =>
  release.from._tag === 'Archive'
    ? {
        _tag: 'Release',
        plugin: release.name,
        url: release.from.url,
        hash: release.from.hash,
      }
    : { _tag: 'Folder', path: release.from.path };
