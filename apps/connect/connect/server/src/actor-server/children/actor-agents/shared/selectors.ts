import type { InstanceOf } from '@kestack/kabuki/types';
import { MAIN_PROVIDERS } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type {
  AgentSeen,
  AgentsSeen,
  ClaudeCodeWork,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { keepKey } from '../../../shared/index.ts';
import type { AgentsShape, Agent } from '../shape.ts';

type Model = InstanceOf<typeof AgentsShape>['model'];

export const samePlace = (
  one: Pick<Agent, 'provider' | 'home'>,
  other: Pick<Agent, 'provider' | 'home'>,
) => one.provider === other.provider && one.home === other.home;

export const mainProvider = (provider: string) =>
  MAIN_PROVIDERS.find(({ id }) => id === provider);

export const isWorking = (
  work: ClaudeCodeWork | null,
): work is Exclude<ClaudeCodeWork, { readonly _tag: 'Failed' }> =>
  work !== null && work._tag !== 'Failed';

export const put = (
  agents: ReadonlyArray<Agent>,
  agent: Agent,
): ReadonlyArray<Agent> =>
  agents.some(({ agentId }) => agentId === agent.agentId)
    ? agents.map((one) => (one.agentId === agent.agentId ? agent : one))
    : [...agents, agent];

export const liveAgents = ({ agents }: Pick<Model, 'agents'>) =>
  agents
    .filter(({ removedAt }) => removedAt === null)
    .toSorted((one, other) => one.addedAt - other.addedAt);

export const isChecking = ({ checks }: Pick<Model, 'checks'>, id: string) => {
  const check = checks[id];
  return check !== undefined && check.asked > check.answered;
};

export const toCheck = (model: Model) =>
  liveAgents(model).filter(({ agentId }) => isChecking(model, agentId));

export const toRead = (model: Model) =>
  liveAgents(model).filter(({ agentId }) => {
    const check = model.checks[agentId];
    return (
      check?.status?._tag === 'Ready' &&
      !isChecking(model, agentId) &&
      model.usages[agentId]?.asked !== check.answered
    );
  });

export const toSignIn = ({ signIns }: Pick<Model, 'signIns'>) =>
  Object.entries(signIns)
    .filter(([, { step }]) => step._tag !== 'Failed')
    .map(([agentId, signing]) => keepKey(agentId, signing));

export const without = <A>(all: Readonly<Record<string, A>>, id: string) => {
  const { [id]: _, ...others } = all;
  return others;
};

export const checkKey = ({ checks }: Model, { agentId }: Agent) =>
  `${agentId}#${checks[agentId]?.asked ?? 0}`;

const seenAgent = (model: Model, { agentId, provider, name }: Agent) => {
  const status = model.checks[agentId]?.status ?? null;
  return {
    agentId,
    provider,
    name,
    takesKey: mainProvider(provider)?.takesKey ?? true,
    status,
    isChecking: isChecking(model, agentId),
    usage:
      status?._tag === 'Ready' ? (model.usages[agentId]?.usage ?? null) : null,
    signIn: model.signIns[agentId]?.step ?? null,
  } satisfies AgentSeen;
};

export const seenAgents = (model: Model): AgentsSeen => ({
  agents: liveAgents(model).map((agent) => seenAgent(model, agent)),
  claudeCode: model.claudeCode,
});

export const waitingFor = (model: Model, provider: string) =>
  liveAgents(model).find(({ agentId, provider: its }) => {
    const status = model.checks[agentId]?.status;
    return (
      its === provider &&
      (status?._tag === 'SignedOut' ||
        status?._tag === 'Missing' ||
        status?._tag === 'Outdated')
    );
  });
