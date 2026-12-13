import { Schema } from 'effect';
import { PluginName, type PluginSource, type Reach } from '../shared/index.js';

export const BOT = 'bot';

export const isOfficial = (source: PluginSource): boolean =>
  source._tag === 'Official';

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

export const Door = Schema.Literals([
  'ui',
  'rpc',
  'files',
  'mcp',
  'restart',
  'live',
]);
export type Door = typeof Door.Type;

export interface Target {
  readonly plugin: string;
  readonly door: Door;
  readonly computer?: string | undefined;
}

export interface CallingPlugin {
  readonly name: string;
  readonly reach?: Reach | undefined;
  readonly official: boolean;
}

export const pluginCaller = (plugin: CallingPlugin): Caller =>
  plugin.official && plugin.name === BOT && plugin.reach === 'all'
    ? { _tag: 'Bot' }
    : { _tag: 'Plugin', name: plugin.name };

export const mayCall = (caller: Caller, target: Target): boolean => {
  switch (caller._tag) {
    case 'You':
      return true;
    case 'Plugin':
      return caller.name === target.plugin;
    case 'Bot':
      return target.door === 'mcp';
    case 'Chat':
      return (
        target.door === 'mcp' &&
        caller.plugin === target.plugin &&
        caller.computer === target.computer
      );
  }
};
