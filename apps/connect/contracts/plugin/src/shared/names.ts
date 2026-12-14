import { Schema } from 'effect';

export const PluginName = Schema.String.check(
  Schema.isPattern(/^[a-z0-9][a-z0-9-]{0,62}$/),
);

export const PluginHash = Schema.String.check(
  Schema.isPattern(/^[a-f0-9]{64}$/),
);

export const PluginUses = Schema.Union([
  Schema.Literal('*'),
  Schema.Array(PluginName),
]);
export type PluginUses = typeof PluginUses.Type;

export const Reach = Schema.Literal('all');
export type Reach = typeof Reach.Type;

export const Runner = Schema.Literals(['process', 'docker']);
export type Runner = typeof Runner.Type;

export const ComputerKind = Schema.Literals(['mac', 'linux', 'windows']);
export type ComputerKind = typeof ComputerKind.Type;

const CONNECTS_OWN_NAME = 'connect';

export const isPluginName = (name: string) =>
  /^[a-z0-9][a-z0-9-]{0,62}$/.test(name) &&
  !name.includes('--') &&
  name !== CONNECTS_OWN_NAME;
