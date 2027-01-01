import type { AgentSeen, ChatSettings } from '../../../../replica/index.ts';

type Known = Pick<AgentSeen, 'status'>;

export const AUTOMATIC = 'Automatic';

export const EFFORTS = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  xhigh: 'Very high',
  max: 'Highest',
} as const satisfies Record<NonNullable<ChatSettings['effort']>, string>;

export const models = ({ status }: Known) =>
  status?._tag === 'Ready' ? status.models : [];

export const isModelGone = (agent: Known, model: string | null) =>
  model !== null &&
  models(agent).length > 0 &&
  !models(agent).some(({ id }) => id === model);

const modelOf = (agent: Known, model: string | null) =>
  models(agent).find(({ id, isRecommended }) =>
    model === null ? isRecommended : id === model,
  );

export const modelName = (agent: Known, model: string) =>
  modelOf(agent, model)?.name ?? model;

export const effortsOf = (agent: Known, model: string | null) =>
  modelOf(agent, model)?.efforts ?? [];

export const speedsOf = (agent: Known, model: string | null) =>
  modelOf(agent, model)?.speeds ?? [];

export const withModel = (
  agent: Known,
  { effort, speed }: ChatSettings,
  model: string,
): ChatSettings => ({
  model,
  effort:
    effort !== null && effortsOf(agent, model).includes(effort) ? effort : null,
  speed: speedsOf(agent, model).some(({ id }) => id === speed) ? speed : null,
});

const FASTER = 'Faster';

export const howLine = (
  agent: Known | null,
  { model, effort, speed }: ChatSettings,
) => {
  const known =
    agent === null
      ? undefined
      : speedsOf(agent, model).find(({ id }) => id === speed);
  return [
    ...(effort === null ? [] : [`${EFFORTS[effort]} thinking`]),
    ...(speed === null ? [] : [known?.name ?? FASTER]),
  ].join(' · ');
};

const NO_ACCOUNT = 'No account';

export const modelUsed = (
  agent: AgentSeen | null,
  settings: ChatSettings | null,
) => {
  if (agent === null) return NO_ACCOUNT;
  const model = settings?.model ?? null;
  return modelOf(agent, model)?.name ?? model ?? agent.name;
};

export const shortSetup = (
  agent: AgentSeen | null,
  settings: ChatSettings | null,
) => {
  if (agent === null) return NO_ACCOUNT;
  const model = settings?.model ?? null;
  return model === null ? agent.name : modelName(agent, model);
};

export const setupLine = (
  agent: AgentSeen | null,
  settings: ChatSettings | null,
) =>
  [
    shortSetup(agent, settings),
    agent === null || settings === null ? '' : howLine(agent, settings),
  ]
    .filter((part) => part !== '')
    .join(' · ');
