import { Schema } from 'effect';
import { SemVer } from '../shared/index.js';

export const LOCAL_PREFIX = 'local-';

const isSemVer = Schema.is(SemVer);

export const releaseTag = (plugin: string, version: string) =>
  `${plugin}@${version}`;

export const releaseAsset = (plugin: string, version: string) =>
  `${plugin}-${version}.tgz`;

export const versionOfTag = (plugin: string, tag: string): string | null => {
  const prefix = `${plugin}@`;
  if (!tag.startsWith(prefix)) return null;
  const version = tag.slice(prefix.length);
  return isSemVer(version) ? version : null;
};

export const localVersion = (hash: string) =>
  `${LOCAL_PREFIX}${hash.slice(0, 12)}`;
