import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { Console, Effect, Schema } from 'effect';
import { releaseAsset } from '@kestack/connect-plugin-contract/package';
import { SemVer } from '@kestack/connect-plugin-contract/shared';
import { Build } from '../../services/build/contract/index.js';
import { packFolder } from '../../services/releases/real/index.js';
import type { Wiring } from '../shared.js';

const sizeOf = (bytes: number) => `${(bytes / 1024).toFixed(1)} kB`;

const shown = (path: string) => relative(process.cwd(), path) || '.';

const Versioned = Schema.fromJsonString(Schema.Struct({ version: SemVer }));

const versionOf = (root: string) =>
  Effect.try({
    try: () =>
      Schema.decodeUnknownSync(Versioned)(
        readFileSync(join(root, 'package.json'), 'utf8'),
      ).version,
    catch: () =>
      new Error(`${root}/package.json has no version to name the Release by`),
  });

const tgzOf = (out: string, plugin: string, root: string) =>
  Effect.gen(function* () {
    const version = yield* versionOf(root);
    const bytes = yield* packFolder(out);
    const file = join(dirname(out), releaseAsset(plugin, version));
    yield* Effect.try({
      try: () => writeFileSync(file, bytes),
      catch: (cause) => new Error(`Could not write ${file}`, { cause }),
    });
    return { file, bytes: bytes.length };
  });

export const build =
  (wiring: Wiring) => (folder: string, flags: { readonly tgz: boolean }) =>
    Effect.gen(function* () {
      const root = resolve(folder);
      const built = yield* Effect.flatMap(Build, (each) => each.build(root));
      const lines = [
        `Built ${built.name} into ${shown(built.out)}`,
        ...built.files.map(({ file, bytes }) => `  ${file}  ${sizeOf(bytes)}`),
      ];
      if (flags.tgz) {
        const tgz = yield* tgzOf(built.out, built.name, root);
        lines.push(`Packed ${shown(tgz.file)}  ${sizeOf(tgz.bytes)}`);
      }
      yield* Console.log(lines.join('\n'));
    }).pipe(Effect.provide(wiring.build));
