import { Schema } from 'effect';

export const BUNDLE_ENTRY = 'index.html';

const BundlePath = Schema.String.check(
  Schema.makeFilter(
    (path: string) =>
      path.length > 0 &&
      path.length <= 1024 &&
      !path.startsWith('/') &&
      !path.includes('\\') &&
      path
        .split('/')
        .every((part) => part !== '' && part !== '.' && part !== '..'),
    { expected: 'a relative path with no empty, . or .. part' },
  ),
);

export const BundleFile = Schema.Struct({
  path: BundlePath,
  sha256: Schema.String.check(Schema.isPattern(/^[0-9a-f]{64}$/)),
  size: Schema.Int.check(Schema.isGreaterThanOrEqualTo(0)),
});
export type BundleFile = typeof BundleFile.Type;

export const Bundle = Schema.Struct({
  name: Schema.String,
  version: Schema.String,
  entry: BundlePath,
  files: Schema.Array(BundleFile),
});
export type Bundle = typeof Bundle.Type;
