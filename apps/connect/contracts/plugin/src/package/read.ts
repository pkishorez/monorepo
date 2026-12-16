import { Effect, Option, Schema } from 'effect';
import {
  PACKAGE_FILE,
  type PackageFileName,
  packageHash,
  PluginPackageJson,
  type PluginPackage,
} from './manifest.js';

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

const decodeObject = Schema.decodeUnknownOption(
  Schema.fromJsonString(Schema.Record(Schema.String, Schema.Unknown)),
);

const builtByAnOlderKit = (text: string) =>
  Option.match(decodeObject(text), {
    onNone: () => false,
    onSome: (fields) => !Object.hasOwn(fields, 'contracts'),
  });

export const readPackage = (
  bytes: Uint8Array,
): Effect.Effect<PluginPackage, PackageInvalid> => {
  const text = new TextDecoder().decode(bytes);
  return decodePackage(text).pipe(
    Effect.mapError(
      (error) =>
        new PackageInvalid({
          why: builtByAnOlderKit(text)
            ? `its ${PACKAGE_FILE} names no contracts, so an older kit built it: rebuild the Plugin with the current kit`
            : `${PACKAGE_FILE} is not a Package: ${error.message}`,
        }),
    ),
  );
};

export const filesOf = (
  pkg: PluginPackage,
): ReadonlyArray<readonly [PackageFileName, string]> =>
  Object.entries(pkg.files).flatMap(([file, hash]) =>
    hash === undefined ? [] : [[file as PackageFileName, hash] as const],
  );

export interface LoadedPackage {
  readonly hash: string;
  readonly package: PluginPackage;
  readonly files: ReadonlyMap<PackageFileName, Uint8Array>;
}

export const loadPackage = <E, R>(
  read: (file: PackageFileName) => Effect.Effect<Uint8Array | null, E, R>,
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
    const files = new Map<PackageFileName, Uint8Array>([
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
