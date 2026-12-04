import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import {
  HarnessFailed,
  HarnessNotEnabled,
  HarnessNotReady,
  ProjectNotFound,
} from './errors.ts';

export const HARNESSES = ['claude', 'codex', 'antigravity'] as const;

export const Harness = Schema.Literals(HARNESSES);
export type Harness = typeof Harness.Type;

export const HARNESS_NAMES: Readonly<Record<Harness, string>> = {
  claude: 'Claude Code',
  codex: 'Codex',
  antigravity: 'Antigravity',
};

export const FORKS: Readonly<Record<Harness, boolean>> = {
  claude: true,
  codex: true,
  antigravity: false,
};

export const DEFAULT_MODEL = 'default';

export const Model = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  autoMode: Schema.Boolean,
});
export type Model = typeof Model.Type;

const model = (id: string, name: string): Model => ({
  id,
  name,
  autoMode: true,
});

export const MODELS: Readonly<Record<Harness, ReadonlyArray<Model>>> = {
  claude: [
    model(DEFAULT_MODEL, 'Default'),
    model('opus', 'Opus'),
    model('sonnet', 'Sonnet'),
    model('haiku', 'Haiku'),
  ],
  codex: [
    model(DEFAULT_MODEL, 'Default'),
    model('gpt-6.1-terra', 'GPT-6.1 Terra'),
    model('gpt-6.1-sol', 'GPT-6.1 Sol'),
    model('gpt-6-luna', 'GPT-6 Luna'),
  ],
  antigravity: [
    model(DEFAULT_MODEL, 'Default'),
    model('gemini-4-neon', 'Gemini 4 Neon'),
    model('gemini-3.8-flash', 'Gemini 3.8 Flash'),
  ],
};

export const Effort = Schema.Literals([
  'low',
  'medium',
  'high',
  'xhigh',
  'max',
]);
export type Effort = typeof Effort.Type;

export const EFFORTS: Readonly<Record<Harness, ReadonlyArray<Effort>>> = {
  claude: ['low', 'medium', 'high', 'xhigh', 'max'],
  codex: ['low', 'medium', 'high', 'xhigh', 'max'],
  antigravity: ['low', 'medium', 'high'],
};

export const Found = Schema.Union([
  Schema.TaggedStruct('Checking', {}),
  Schema.TaggedStruct('Ready', { version: Schema.NullOr(Schema.String) }),
  Schema.TaggedStruct('SignedOut', { signIn: Schema.String }),
  Schema.TaggedStruct('Missing', { install: Schema.String }),
  Schema.TaggedStruct('Failed', { why: Schema.String }),
]);
export type Found = typeof Found.Type;

export const HarnessCard = Schema.Struct({
  harness: Harness,
  found: Found,
  enabled: Schema.Boolean,
  models: Schema.Array(Model),
});
export type HarnessCard = typeof HarnessCard.Type;

export const SKILL_SOURCES = [
  'project',
  'personal',
  'plugin',
  'system',
  'other',
] as const;

export const SkillSource = Schema.Literals(SKILL_SOURCES);
export type SkillSource = typeof SkillSource.Type;

export const Skill = Schema.Struct({
  name: Schema.String,
  description: Schema.String,
  source: Schema.optionalKey(SkillSource),
  plugin: Schema.optionalKey(Schema.String),
});
export type Skill = typeof Skill.Type;

const OnHarness = { harness: Harness };

export const HarnessesApi = RpcGroup.make(
  Rpc.make('Harnesses', { success: Schema.Array(HarnessCard), stream: true }),
  Rpc.make('CheckHarnesses', { success: Schema.Void }),
  Rpc.make('EnableHarness', {
    payload: OnHarness,
    success: HarnessCard,
    error: HarnessNotReady,
  }),
  Rpc.make('DisableHarness', { payload: OnHarness, success: HarnessCard }),
  Rpc.make('TestHarness', {
    payload: OnHarness,
    success: Schema.String,
    error: Schema.Union([HarnessNotEnabled, HarnessFailed]),
  }),
  Rpc.make('Skills', {
    payload: { project: Schema.String, harness: Harness },
    success: Schema.Array(Skill),
    error: Schema.Union([ProjectNotFound, HarnessNotEnabled, HarnessFailed]),
  }),
);
