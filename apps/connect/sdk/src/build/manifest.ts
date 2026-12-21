import { createHash } from 'node:crypto';
import { Schema } from 'effect';
import { NEEDS } from '../app-contract/index.ts';

export const SERVER_FILE = 'server.mjs';
export const UI_FILE = 'ui.mjs';
export const MANIFEST_FILE = 'app.json';

export const AppPackage = Schema.Struct({
  version: Schema.String,
  connect: Schema.Struct({
    id: Schema.String.check(Schema.isPattern(/^[a-z][a-z0-9-]*$/)),
    name: Schema.String,
    icon: Schema.String,
    description: Schema.String,
  }),
});

const sha256 = (bytes: Uint8Array) =>
  createHash('sha256').update(bytes).digest('hex');

export const appManifest = (
  { version, connect }: AppPackage,
  built: { readonly server: Uint8Array; readonly ui: Uint8Array },
) => ({
  ...connect,
  version,
  needs: NEEDS,
  sha256: { [SERVER_FILE]: sha256(built.server), [UI_FILE]: sha256(built.ui) },
});

export type AppPackage = typeof AppPackage.Type;
export type AppManifest = ReturnType<typeof appManifest>;
