import type {
  SDKControlGetUsageResponse,
  SDKControlInitializeResponse,
} from '@anthropic-ai/claude-agent-sdk';
import { Effect, Schema } from 'effect';
import {
  ClaudeError,
  type About,
  type Limits,
  type Window,
  type WindowKind,
} from '../contract/index.js';

type Usage = SDKControlGetUsageResponse;

type Plan = NonNullable<Usage['rate_limits']>;

type Span = {
  readonly utilization: number | null;
  readonly resets_at: string | null;
};

const EffortSchema = Schema.Literals(['low', 'medium', 'high', 'xhigh', 'max']);

const ProviderSchema = Schema.Literals([
  'firstParty',
  'bedrock',
  'vertex',
  'foundry',
  'anthropicAws',
  'anthropicGoogleCloud',
  'mantle',
  'gateway',
]);

const WindowSchema = Schema.Struct({
  kind: Schema.Literals([
    'session',
    'weekly',
    'weeklyOpus',
    'weeklySonnet',
    'weeklyOauthApps',
    'weeklyModel',
  ]),
  model: Schema.NullOr(Schema.String),
  used: Schema.Finite,
  resetsAt: Schema.Date,
});

const LimitsSchema: Schema.Codec<Limits> = Schema.Struct({
  available: Schema.Boolean,
  windows: Schema.Array(WindowSchema),
  extra: Schema.NullOr(
    Schema.Struct({
      enabled: Schema.Boolean,
      used: Schema.NullOr(Schema.Finite),
      limit: Schema.NullOr(Schema.Finite),
      currency: Schema.NullOr(Schema.String),
    }),
  ),
});

const AboutSchema: Schema.Codec<About> = Schema.Struct({
  account: Schema.Struct({
    email: Schema.NullOr(Schema.String),
    organization: Schema.NullOr(Schema.String),
    plan: Schema.NullOr(Schema.String),
    provider: Schema.NullOr(ProviderSchema),
    apiKey: Schema.NullOr(Schema.String),
  }),
  version: Schema.NullOr(Schema.String),
  models: Schema.Array(
    Schema.Struct({
      id: Schema.String,
      model: Schema.String,
      name: Schema.String,
      description: Schema.String,
      efforts: Schema.Array(EffortSchema),
      adaptiveThinking: Schema.Boolean,
      fastMode: Schema.Boolean,
      autoMode: Schema.Boolean,
    }),
  ),
  commands: Schema.Array(
    Schema.Struct({
      name: Schema.String,
      description: Schema.String,
      argumentHint: Schema.NullOr(Schema.String),
      aliases: Schema.Array(Schema.String),
      builtin: Schema.Boolean,
    }),
  ),
  agents: Schema.Array(
    Schema.Struct({
      name: Schema.String,
      description: Schema.String,
      model: Schema.NullOr(Schema.String),
    }),
  ),
  limits: LimitsSchema,
});

const spansOf = (
  plan: Plan,
): ReadonlyArray<readonly [WindowKind, Span | null | undefined]> => [
  ['session', plan.five_hour],
  ['weekly', plan.seven_day],
  ['weeklyOpus', plan.seven_day_opus],
  ['weeklySonnet', plan.seven_day_sonnet],
  ['weeklyOauthApps', plan.seven_day_oauth_apps],
];

const windowOf = (
  kind: WindowKind,
  model: string | null,
  span: Span | null | undefined,
): ReadonlyArray<Window> =>
  span?.utilization == null || span.resets_at == null
    ? []
    : [
        {
          kind,
          model,
          used: span.utilization,
          resetsAt: new Date(span.resets_at),
        },
      ];

const limitsOf = (usage: Usage): Limits => {
  const plan = usage.rate_limits_available ? usage.rate_limits : null;
  if (plan === null) return { available: false, windows: [], extra: null };
  const extra = plan.extra_usage;
  return {
    available: true,
    windows: [
      ...spansOf(plan).flatMap(([kind, span]) => windowOf(kind, null, span)),
      ...(plan.model_scoped ?? []).flatMap((scoped) =>
        windowOf('weeklyModel', scoped.display_name, scoped),
      ),
    ],
    extra:
      extra == null
        ? null
        : {
            enabled: extra.is_enabled,
            used: extra.used_credits,
            limit: extra.monthly_limit,
            currency: extra.currency ?? null,
          },
  };
};

const aboutOf = (
  started: SDKControlInitializeResponse,
  usage: Usage,
): About => ({
  account: {
    email: started.account.email ?? null,
    organization: started.account.organization ?? null,
    plan: usage.subscription_type,
    provider: started.account.apiProvider ?? null,
    apiKey:
      started.account.apiKeySource === undefined ||
      started.account.apiKeySource === 'none'
        ? null
        : started.account.apiKeySource,
  },
  version: started.claude_code_version ?? null,
  models: started.models.map((model) => ({
    id: model.value,
    model: model.resolvedModel ?? model.value,
    name: model.displayName,
    description: model.description,
    efforts: model.supportedEffortLevels ?? [],
    adaptiveThinking: model.supportsAdaptiveThinking ?? false,
    fastMode: model.supportsFastMode ?? false,
    autoMode: model.supportsAutoMode ?? false,
  })),
  commands: started.commands.map((command) => ({
    name: command.name,
    description: command.description,
    argumentHint: command.argumentHint === '' ? null : command.argumentHint,
    aliases: command.aliases ?? [],
    builtin: command.builtin ?? false,
  })),
  agents: started.agents.map((agent) => ({
    name: agent.name,
    description: agent.description,
    model: agent.model ?? null,
  })),
  limits: limitsOf(usage),
});

const checked = <A>(schema: Schema.Codec<A>, value: A) =>
  Schema.decodeUnknownEffect(schema)(value).pipe(
    Effect.mapError(
      (cause) =>
        new ClaudeError({
          message: `Claude Code answered in a shape the toolkit does not know: ${cause.message}`,
          cause,
        }),
    ),
  );

export const checkedAbout = (
  started: SDKControlInitializeResponse,
  usage: Usage,
) => Effect.suspend(() => checked(AboutSchema, aboutOf(started, usage)));

export const checkedLimits = (usage: Usage) =>
  Effect.suspend(() => checked(LimitsSchema, limitsOf(usage)));
