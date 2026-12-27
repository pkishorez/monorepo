import { Schema } from 'effect';
import { CONNECT } from '../app-contract/index.ts';

export const AppPackage = Schema.Struct({
  connect: Schema.Struct({
    id: Schema.String.check(Schema.isPattern(/^[a-z][a-z0-9-]*$/)),
    name: Schema.String,
    icon: Schema.String,
    description: Schema.String,
  }),
});

export const appManifest = ({ connect }: AppPackage) => ({
  ...connect,
  connect: CONNECT,
});

export type AppPackage = typeof AppPackage.Type;
export type AppManifest = ReturnType<typeof appManifest>;
