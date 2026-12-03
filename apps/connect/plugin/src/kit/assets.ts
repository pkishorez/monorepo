import { Effect } from 'effect';
import type { PluginAssets } from '../contract/index.js';

const encoded = (file: string) =>
  file
    .split('/')
    .filter((part) => part !== '' && part !== '.' && part !== '..')
    .map(encodeURIComponent)
    .join('/');

const withoutFolder = (file: string) =>
  file.replace(/^\.?\/+/, '').replace(/^assets\/+/, '');

export const assetsAt = (
  prefix: string,
  files: () => ReadonlyArray<string>,
): PluginAssets => {
  const refOf = (file: string) =>
    `${prefix.replace(/\/+$/, '')}/${encoded(file)}`;
  return {
    ref: (file) => refOf(withoutFolder(file)),
    list: Effect.sync(() => files().map(refOf)),
  };
};
