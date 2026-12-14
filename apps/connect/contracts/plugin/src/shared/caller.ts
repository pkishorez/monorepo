import { Schema } from 'effect';
import { PluginName } from './names.js';

export const Caller = Schema.Union([
  Schema.TaggedStruct('You', {}),
  Schema.TaggedStruct('Plugin', { name: PluginName }),
  Schema.TaggedStruct('Bot', {}),
  Schema.TaggedStruct('Chat', {
    plugin: PluginName,
    computer: Schema.NonEmptyString,
  }),
]);
export type Caller = typeof Caller.Type;
