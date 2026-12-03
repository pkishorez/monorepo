import { Effect, Schema } from 'effect';
import {
  PACKAGE_FILE,
  packageHash,
  PluginPackageJson,
  type PluginPackage,
} from '@kestack/connect-plugin';
import type { RegistryFileName } from './paths.js';

export class PackageInvalid extends Schema.TaggedError<PackageInvalid>()(
  'PackageInvalid',
  { why: Schema.String },
) {
  override get message() {
    return this.why;
  }
}

export const sha256 = packageHash;

export const verify = (
  bytes: Uint8Array,
  expected: string,
  name = 'a file',
): Effect.Effect<Uint8Array, PackageInvalid> =>
  Effect.flatMap(sha256(bytes), (actual) =>
    actual === expected.toLowerCase()
      ? Effect.succeed(bytes)
      : Effect.fail(
          new PackageInvalid({
            why: `${name} has sha256 ${actual}, not ${expected}`,
          }),
        ),
  );

const decodePackage = Schema.decodeUnknownEffect(PluginPackageJson);

export const readPackage = (
  bytes: Uint8Array,
): Effect.Effect<PluginPackage, PackageInvalid> =>
  decodePackage(new TextDecoder().decode(bytes)).pipe(
    Effect.mapError(
      (error) =>
        new PackageInvalid({
          why: `${PACKAGE_FILE} is not a Package: ${error.message}`,
        }),
    ),
  );

export const filesOf = (
  pkg: PluginPackage,
): ReadonlyArray<readonly [RegistryFileName, string]> =>
  Object.entries(pkg.files).flatMap(([file, hash]) =>
    hash === undefined ? [] : [[file as RegistryFileName, hash] as const],
  );

export interface LoadedPackage {
  readonly hash: string;
  readonly package: PluginPackage;
  readonly files: ReadonlyMap<RegistryFileName, Uint8Array>;
}

export const loadPackage = <E, R>(
  read: (file: RegistryFileName) => Effect.Effect<Uint8Array | null, E, R>,
  expected?: string,
): Effect.Effect<LoadedPackage, PackageInvalid | E, R> =>
  Effect.gen(function* () {
    const manifest = yield* read(PACKAGE_FILE);
    if (manifest === null)
      return yield* new PackageInvalid({ why: `it has no ${PACKAGE_FILE}` });
    const hash = yield* sha256(manifest);
    if (expected !== undefined && hash !== expected.toLowerCase())
      return yield* new PackageInvalid({
        why: `its ${PACKAGE_FILE} has sha256 ${hash}, not ${expected}`,
      });
    const pkg = yield* readPackage(manifest);
    const files = new Map<RegistryFileName, Uint8Array>([
      [PACKAGE_FILE, manifest],
    ]);
    for (const [file, fileHash] of filesOf(pkg)) {
      const bytes = yield* read(file);
      if (bytes === null)
        return yield* new PackageInvalid({
          why: `its ${PACKAGE_FILE} lists ${file}, which it does not have`,
        });
      files.set(file, yield* verify(bytes, fileHash, file));
    }
    return { hash, package: pkg, files };
  });
