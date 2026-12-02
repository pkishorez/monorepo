import { Schema } from 'effect';
import {
  PluginHash,
  PluginName,
  PluginStatus,
} from '../../heartbeat/contract/index.js';

export const CUSTOM_PREFIX = 'custom-';

export const CustomName = Schema.String.check(
  Schema.isPattern(/^[a-z0-9][a-z0-9-]{0,55}$/),
);

export const CustomManifest = Schema.Struct({
  name: CustomName,
  title: Schema.NonEmptyString.check(Schema.isMaxLength(40)),
  about: Schema.String.check(Schema.isMaxLength(300)),
});
export type CustomManifest = typeof CustomManifest.Type;

export const CustomPlugin = Schema.Struct({
  plugin: PluginName,
  title: Schema.String,
  about: Schema.String,
  hash: PluginHash,
  page: PluginHash,
  status: Schema.NullOr(PluginStatus),
});
export type CustomPlugin = typeof CustomPlugin.Type;

export class NoSuchCustom extends Schema.TaggedError<NoSuchCustom>()(
  'NoSuchCustom',
  { plugin: Schema.String },
) {}

export const customPlugin = (name: string) => `${CUSTOM_PREFIX}${name}`;

export const isCustom = (plugin: string) => plugin.startsWith(CUSTOM_PREFIX);
