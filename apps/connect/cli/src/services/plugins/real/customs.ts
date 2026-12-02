import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Effect, Schema } from 'effect';
import { CustomManifest } from '../../../server/rpc/computer/contract/index.js';
import type { FoundCustom } from '../contract/index.js';

export const MANIFEST = 'manifest.json';
export const SERVER = 'plugin.mjs';
export const PAGE = 'ui.html';

const decodeManifest = Schema.decodeUnknownSync(
  Schema.fromJsonString(CustomManifest),
);

const sha256 = (file: string) =>
  createHash('sha256').update(readFileSync(file)).digest('hex');

const foundIn = (folder: string, name: string): FoundCustom | string => {
  const at = join(folder, name);
  const file = join(at, SERVER);
  const pageFile = join(at, PAGE);
  for (const needed of [MANIFEST, SERVER, PAGE])
    if (!existsSync(join(at, needed))) return `${name} has no ${needed}`;
  let manifest: CustomManifest;
  try {
    manifest = decodeManifest(readFileSync(join(at, MANIFEST), 'utf8'));
  } catch (error) {
    return `${name}/${MANIFEST} is not a manifest: ${error instanceof Error ? error.message : String(error)}`;
  }
  if (manifest.name !== name)
    return `${name}/${MANIFEST} names it ${JSON.stringify(manifest.name)}, not its folder's name`;
  return {
    manifest,
    hash: sha256(file),
    page: sha256(pageFile),
    file,
    pageFile,
  };
};

export const customs = (folder: string) =>
  Effect.gen(function* () {
    const names = yield* Effect.sync(() =>
      existsSync(folder)
        ? readdirSync(folder, { withFileTypes: true })
            .filter((entry) => entry.isDirectory())
            .map((entry) => entry.name)
            .sort()
        : [],
    );
    const found: Array<FoundCustom> = [];
    for (const name of names) {
      const each = yield* Effect.sync(() => foundIn(folder, name));
      if (typeof each === 'string')
        yield* Effect.logDebug(`Custom plugin skipped: ${each}`);
      else found.push(each);
    }
    return found;
  });

export const page = (file: string) =>
  Effect.sync(() => (existsSync(file) ? readFileSync(file, 'utf8') : null));
