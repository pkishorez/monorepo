import type { InstanceOf } from '@kestack/kabuki/types';
import type { AgentSeen } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { keepKey } from '../../../shared/index.ts';
import type { AgentsShape, Agent } from '../shape.ts';

type Model = InstanceOf<typeof AgentsShape>['model'];

export const usualAgents = (
  homes: Readonly<Record<Agent['kind'], string>>,
): ReadonlyArray<Agent> =>
  (['Claude', 'Codex'] as const).map((kind) => ({
    agentId: kind.toLowerCase(),
    list: 'all',
    kind,
    name: kind,
    home: homes[kind],
    model: null,
    effort: null,
    addedAt: 0,
    firstSince: null,
    removedAt: null,
  }));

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

const usedFirst = (model: Model) => {
  const agents = liveAgents(model);
  const chosen = agents
    .filter(({ firstSince }) => firstSince !== null)
    .toSorted((one, other) => (other.firstSince ?? 0) - (one.firstSince ?? 0));
  return (
    chosen[0] ??
    agents.find(
      ({ agentId }) => model.checks[agentId]?.status?._tag === 'Ready',
    ) ??
    agents[0]
  )?.agentId;
};

export const seenAgents = (model: Model): ReadonlyArray<AgentSeen> => {
  const first = usedFirst(model);
  return liveAgents(model).map((agent) => ({
    agentId: agent.agentId,
    kind: agent.kind,
    name: agent.name,
    home: agent.home,
    model: agent.model,
    effort: agent.effort,
    isFirst: agent.agentId === first,
    status: model.checks[agent.agentId]?.status ?? null,
    isChecking: isChecking(model, agent.agentId),
    usage:
      model.checks[agent.agentId]?.status?._tag === 'Ready'
        ? (model.usages[agent.agentId]?.usage ?? null)
        : null,
    signIn: model.signIns[agent.agentId]?.step ?? null,
  }));
};

const homesInUse = ({ agents, keeping }: Pick<Model, 'agents' | 'keeping'>) =>
  [
    ...agents,
    ...Object.values(keeping).flatMap(({ before }) => before ?? []),
  ].filter(({ removedAt }) => removedAt === null);

export const whyNotUsable = (
  model: Pick<Model, 'agents' | 'keeping'>,
  { home, except }: { readonly home: string; readonly except: string | null },
) => {
  const user = homesInUse(model).find(
    (agent) => agent.home === home && agent.agentId !== except,
  );
  return user === undefined ? null : `${user.name} already uses this folder.`;
};
