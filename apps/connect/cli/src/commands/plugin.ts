import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { Console, Effect } from 'effect';
import { PACKAGE_FILE } from '@kestack/connect-plugin';
import {
  type AddSource,
  ComputerRegistry,
  layer as folderLayer,
} from '@kestack/connect-registry/folder';
import { catalogNames } from '../services/registry/real/index.js';
import { readConnection } from '../services/store/real/index.js';
import { foldersOf } from './shared.js';

const sourceOf = (given: string): AddSource => {
  if (/^https?:\/\//.test(given)) return { url: given };
  const path = resolve(given);
  const built = join(path, 'dist', 'package');
  return {
    path:
      !existsSync(join(path, PACKAGE_FILE)) &&
      existsSync(join(built, PACKAGE_FILE))
        ? built
        : path,
  };
};

const inRegistry = <A, E>(
  name: string,
  use: (registry: ComputerRegistry['Service']) => Effect.Effect<A, E>,
  checksOfficial = false,
) =>
  Effect.gen(function* () {
    const own = yield* foldersOf(name);
    const kept = checksOfficial
      ? yield* readConnection(own.db).pipe(Effect.orElseSucceed(() => null))
      : null;
    const official =
      kept === null ? new Set<string>() : yield* catalogNames(kept.cloud);
    return yield* Effect.flatMap(ComputerRegistry, use).pipe(
      Effect.provide(
        folderLayer({
          folder: own.registry,
          cache: own.cache,
          reserved: Effect.succeed(official),
        }),
      ),
    );
  }).pipe(Effect.scoped);

const add = (given: string, name: string) =>
  inRegistry(
    name,
    (registry) =>
      Effect.flatMap(registry.add(sourceOf(given)), (listing) =>
        Console.log(
          `Added ${listing.name} ${listing.hash.slice(0, 12)} to ${name}; ke-connect runs it as ${listing.name}/default within a few seconds of serving`,
        ),
      ),
    true,
  );

const remove = (plugin: string, name: string) =>
  inRegistry(name, (registry) =>
    Effect.flatMap(registry.remove(plugin), (removed) =>
      removed
        ? Console.log(`Removed ${plugin} from ${name}; its data is kept`)
        : Effect.fail(new Error(`${name} has no local Plugin ${plugin}`)),
    ),
  );

const list = (name: string) =>
  inRegistry(name, (registry) =>
    Effect.flatMap(registry.list, (listings) =>
      listings.length === 0
        ? Console.log(
            `${name} has no local Plugins; \`ke-connect plugin add <path|url> ${name}\` adds one`,
          )
        : Effect.forEach(listings, (listing) =>
            Console.log(
              [listing.name, listing.hash.slice(0, 12), listing.about].join(
                '\t',
              ),
            ),
          ),
    ),
  );

export const plugin = { add, remove, list };
