import { Schema } from 'effect';
import { CONNECT } from './number.ts';

export const MANIFEST_FILE = 'app.json';

export const SERVER_FILE = 'server.mjs';

export const UI_FILE = 'ui.mjs';

export const AppAbout = Schema.Struct({
  id: Schema.String.check(Schema.isPattern(/^[a-z][a-z0-9-]*$/)),
  name: Schema.String,
  icon: Schema.String,
  description: Schema.String,
});

export const AppPackage = Schema.Struct({
  connect: Schema.Struct({
    ...AppAbout.fields,
    local: Schema.optionalKey(
      Schema.Struct({
        build: Schema.optionalKey(Schema.String),
        output: Schema.optionalKey(Schema.String),
      }),
    ),
  }),
});

export const AppManifest = Schema.Struct({
  ...AppAbout.fields,
  connect: Schema.Finite,
});

export const appManifest = ({ connect }: AppPackage): AppManifest => ({
  id: connect.id,
  name: connect.name,
  icon: connect.icon,
  description: connect.description,
  connect: CONNECT,
});

export type AppAbout = typeof AppAbout.Type;
export type AppManifest = typeof AppManifest.Type;
export type AppPackage = typeof AppPackage.Type;
