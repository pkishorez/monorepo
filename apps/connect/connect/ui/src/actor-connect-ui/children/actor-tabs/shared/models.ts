import type { AgentSeen, ChatSettings } from '../../../../replica/index.ts';

type Known = Pick<AgentSeen, 'status'>;

const SAME_AS_AUTOMATIC = 'default';

export const AUTOMATIC = 'Automatic';

export const EFFORTS = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  xhigh: 'Very high',
  max: 'Highest',
} as const satisfies Record<NonNullable<AgentSeen['effort']>, string>;

const models = ({ status }: Known) =>
  status?._tag === 'Ready' ? status.models : [];

export const modelsToChoose = (agent: Known) =>
  models(agent).filter(({ id }) => id !== SAME_AS_AUTOMATIC);

export const isModelGone = (agent: Known, model: string | null) =>
  model !== null &&
  models(agent).length > 0 &&
  !models(agent).some(({ id }) => id === model);

export const modelName = (agent: Known, model: string | null) =>
  model === null
    ? AUTOMATIC
    : (models(agent).find(({ id }) => id === model)?.name ?? model);

const VERSION = /\d+(\.\d+)*/;

const familyOf = (name: string) => name.replace(VERSION, '').trim();

const newest = new Intl.Collator('en', { numeric: true });

export const modelsByAge = (agent: Known) => {
  const all = modelsToChoose(agent);
  const isOlder = ({ name }: (typeof all)[number]) =>
    all.some(
      (other) =>
        familyOf(other.name) === familyOf(name) &&
        newest.compare(
          VERSION.exec(other.name)?.[0] ?? '',
          VERSION.exec(name)?.[0] ?? '',
        ) > 0,
    );
  return {
    newest: all.filter((model) => !isOlder(model)),
    older: all.filter(isOlder),
  };
};

const modelOf = (agent: Known, model: string | null) =>
  models(agent).find(({ id, isRecommended }) =>
    model === null ? isRecommended : id === model,
  );

export const effortsOf = (agent: Known, model: string | null) =>
  modelOf(agent, model)?.efforts ?? [];

export const speedsOf = (agent: Known, model: string | null) =>
  modelOf(agent, model)?.speeds ?? [];

const FASTER = 'Faster';

export const howLine = (agent: AgentSeen | null, settings: ChatSettings) => {
  const { model, effort } = settings;
  const speed = 'speed' in settings ? settings.speed : null;
  const known =
    agent === null
      ? undefined
      : speedsOf(agent, model).find(({ id }) => id === speed);
  return [
    ...(effort === null ? [] : [`${EFFORTS[effort]} thinking`]),
    ...(speed === null ? [] : [known?.name ?? FASTER]),
  ].join(' · ');
};

export const modelUsed = (
  agent: AgentSeen | null,
  settings: ChatSettings | null,
) => {
  if (agent === null) return 'No agent';
  const model = settings?.model ?? null;
  return modelOf(agent, model)?.name ?? model ?? agent.name;
};

export const shortSetup = (
  agent: AgentSeen | null,
  settings: ChatSettings | null,
) => {
  if (agent === null) return 'No agent';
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
