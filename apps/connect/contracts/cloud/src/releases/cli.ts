import { Schema } from 'effect';
import { PluginHash } from '@kestack/connect-plugin-contract/shared';
import { releaseAssetOf, releaseTagOf } from './release.js';

export const RUNTIME_NAME = 'ke-connect';

export const CLI_RELEASE_FILE = 'cli.json';

export const CliRelease = Schema.Struct({
  version: Schema.NonEmptyString.check(Schema.isMaxLength(64)),
  url: Schema.NonEmptyString.check(Schema.isMaxLength(2048)),
  sha256: PluginHash,
});
export type CliRelease = typeof CliRelease.Type;

export const CliReleaseJson = Schema.fromJsonString(CliRelease);

export const runtimeAssetOf = (sha256: string) =>
  releaseAssetOf(RUNTIME_NAME, sha256);

export const runtimeTagOf = (sha256: string) =>
  releaseTagOf(RUNTIME_NAME, sha256);
