import { Schema } from 'effect';

export const Provider = Schema.Literals([
  'claude',
  'codex',
  'opencode',
  'antigravity',
]);
export type Provider = typeof Provider.Type;

export const Effort = Schema.Literals([
  'low',
  'medium',
  'high',
  'xhigh',
  'max',
]);
export type Effort = typeof Effort.Type;

const ModelId = Schema.NonEmptyString.check(Schema.isMaxLength(256));

export const ModelChoice = Schema.Struct({
  provider: Provider,
  model: ModelId,
  effort: Schema.optionalKey(Effort),
});
export type ModelChoice = typeof ModelChoice.Type;

export const sameModel = (a: ModelChoice, b: ModelChoice) =>
  a.provider === b.provider && a.model === b.model;

export const ModelInfo = Schema.Struct({
  id: ModelId,
  name: Schema.String,
  efforts: Schema.Array(Effort),
  default: Schema.Boolean,
});
export type ModelInfo = typeof ModelInfo.Type;

export const SignedIn = Schema.Union([
  Schema.Boolean,
  Schema.Literal('unknown'),
]);
export type SignedIn = typeof SignedIn.Type;

export const ProviderFound = Schema.Union([
  Schema.TaggedStruct('Missing', {}),
  Schema.TaggedStruct('Installed', {
    version: Schema.NullOr(Schema.String),
    signedIn: SignedIn,
    account: Schema.NullOr(Schema.String),
    models: Schema.Array(ModelInfo),
  }),
]);
export type ProviderFound = typeof ProviderFound.Type;

export const ProviderState = Schema.Struct({
  provider: Provider,
  on: Schema.Boolean,
  found: ProviderFound,
});
export type ProviderState = typeof ProviderState.Type;

export const KEY_ENV_PREFIX = 'CONNECT_KEY_';

export const KeyName = Schema.String.check(
  Schema.isPattern(/^[a-z][a-z0-9_]{0,31}$/),
);
export type KeyName = typeof KeyName.Type;

export const keyEnv = (name: KeyName) =>
  `${KEY_ENV_PREFIX}${name.toUpperCase()}`;

export const KeyChecked = Schema.Literals(['unchecked', 'good', 'bad']);
export type KeyChecked = typeof KeyChecked.Type;

export const KeyInfo = Schema.Struct({
  name: KeyName,
  last4: Schema.String.check(Schema.isMaxLength(4)),
  checked: KeyChecked,
  setAt: Schema.Finite,
});
export type KeyInfo = typeof KeyInfo.Type;
