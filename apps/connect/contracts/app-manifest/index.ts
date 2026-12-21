import { Schema } from 'effect';

export const Versions = Schema.Record(Schema.String, Schema.String);

export const AppManifest = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  icon: Schema.String,
  description: Schema.String,
  version: Schema.String,
  needs: Versions,
  sha256: Versions,
});

export type AppManifest = typeof AppManifest.Type;
