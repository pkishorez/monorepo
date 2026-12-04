import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { Effect, Schema } from 'effect';
import {
  PACKAGE_FILE,
  PluginName,
  PluginPackageJson,
} from '@kestack/connect-plugin';
import {
  byName,
  filesOf,
  type Listing,
  listingOf,
  type Listings,
} from '../contract/index.js';
import { attempt } from './disk.js';

export interface Scan {
  readonly listings: Listings;
  readonly folders: ReadonlyMap<string, string>;
  readonly skipped: ReadonlyMap<string, string>;
}

export const EMPTY: Scan = {
  listings: [],
  folders: new Map(),
  skipped: new Map(),
};

interface Seen {
  readonly mtimeMs: number;
  readonly size: number;
  readonly hash: string;
}

const isName = Schema.is(PluginName);

const decodePackage = Schema.decodeUnknownSync(PluginPackageJson);

const messageOf = (cause: unknown) =>
  cause instanceof Error ? cause.message : String(cause);

export const makeScanner = (folder: string) => {
  const seen = new Map<string, Seen>();

  const hashOf = (path: string) => {
    const { mtimeMs, size } = statSync(path);
    const known = seen.get(path);
    if (known !== undefined && known.mtimeMs === mtimeMs && known.size === size)
      return known.hash;
    const hash = createHash('sha256').update(readFileSync(path)).digest('hex');
    seen.set(path, { mtimeMs, size, hash });
    return hash;
  };

  const listingIn = (
    name: string,
    reserved: ReadonlySet<string>,
  ): Listing | string => {
    if (!isName(name))
      return `${name} is not a Plugin name: lowercase letters, digits and dashes`;
    if (reserved.has(name)) return `${name} is the name of an official Plugin`;
    const at = join(folder, name);
    const manifest = join(at, PACKAGE_FILE);
    if (!existsSync(manifest)) return `${name} has no ${PACKAGE_FILE}`;
    const bytes = readFileSync(manifest);
    let pkg;
    try {
      pkg = decodePackage(bytes.toString('utf8'));
    } catch (cause) {
      return `${name}/${PACKAGE_FILE} is not a Package: ${messageOf(cause)}`;
    }
    if (pkg.name !== name)
      return `${name}/${PACKAGE_FILE} names it ${JSON.stringify(pkg.name)}, not its folder's name`;
    for (const [file, expected] of filesOf(pkg)) {
      const path = join(at, file);
      if (!existsSync(path))
        return `${name}/${PACKAGE_FILE} lists ${file}, which is missing`;
      if (hashOf(path) !== expected)
        return `${name}/${file} is not the one ${PACKAGE_FILE} names: rebuild it`;
    }
    return listingOf(pkg, createHash('sha256').update(bytes).digest('hex'));
  };

  return (reserved: ReadonlySet<string>) =>
    Effect.gen(function* () {
      const names = yield* attempt(folder, () =>
        existsSync(folder)
          ? readdirSync(folder, { withFileTypes: true })
              .filter(
                (entry) => entry.isDirectory() && !entry.name.startsWith('.'),
              )
              .map((entry) => entry.name)
          : [],
      );
      const listings: Array<Listing> = [];
      const folders = new Map<string, string>();
      const skipped = new Map<string, string>();
      for (const name of names) {
        const found = yield* Effect.sync(() => {
          try {
            return listingIn(name, reserved);
          } catch (cause) {
            return `${name} could not be read: ${messageOf(cause)}`;
          }
        });
        if (typeof found === 'string') skipped.set(name, found);
        else {
          listings.push(found);
          folders.set(found.hash, join(folder, name));
        }
      }
      return { listings: byName(listings), folders, skipped } satisfies Scan;
    });
};
