import { Schema } from 'effect';
import { ESchema } from '@kestack/std-toolkit/eschema';
import { PluginName } from '../shared/index.js';

export const MCPS_PATH = '/mcps';

export const TOOL_SEPARATOR = '__';

export const COMPUTER_ARGUMENT = 'computer';

export const COMPUTERS_TOOL = 'computers';

export const TOKEN_NAME_MAX = 64;

export const toolOf = (plugin: string, tool: string) =>
  `${plugin}${TOOL_SEPARATOR}${tool}`;

export const splitTool = (
  name: string,
): { readonly plugin: string; readonly tool: string } | null => {
  const at = name.indexOf(TOOL_SEPARATOR);
  return at <= 0 || at + TOOL_SEPARATOR.length >= name.length
    ? null
    : {
        plugin: name.slice(0, at),
        tool: name.slice(at + TOOL_SEPARATOR.length),
      };
};

export const McpLink = ESchema.make('McpLink', {
  plugin: PluginName,
  title: Schema.String,
  mcp: Schema.String,
}).build();
export type McpLink = typeof McpLink.Type;

export const McpToken = ESchema.make('McpToken', {
  id: Schema.NonEmptyString,
  name: Schema.String,
  createdAt: Schema.Finite,
}).build();
export type McpToken = typeof McpToken.Type;

export const CreatedToken = ESchema.make('CreatedToken', {
  id: Schema.NonEmptyString,
  name: Schema.String,
  createdAt: Schema.Finite,
  token: Schema.NonEmptyString,
}).build();
export type CreatedToken = typeof CreatedToken.Type;
