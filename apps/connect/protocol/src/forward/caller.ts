import { Schema } from 'effect';
import {
  nameOfSource,
  PluginName,
  type PluginSource,
  type Reach,
} from '../shared/index.js';

export const BOT = 'bot';

const OWNER = 'pkishorez';
const REPO = 'monorepo';

export const isOfficial = (source: PluginSource): boolean =>
  nameOfSource(source) === BOT &&
  (source._tag === 'Folder' ||
    (source.owner === OWNER && source.repo === REPO));

export const Caller = Schema.Union([
  Schema.TaggedStruct('You', {}),
  Schema.TaggedStruct('Plugin', { name: PluginName }),
  Schema.TaggedStruct('Bot', {}),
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
  }
};
