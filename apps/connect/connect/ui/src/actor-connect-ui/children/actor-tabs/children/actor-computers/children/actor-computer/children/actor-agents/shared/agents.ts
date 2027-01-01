import type { InstanceOf } from '@kestack/kabuki/types';
import { MAIN_PROVIDERS } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type { AgentSeen } from '../../../../../../../../../../replica/index.ts';
import {
  agentsSeen,
  favouritesOn,
  firstSetup,
  isSignedOut,
  leftLine,
  modelName,
  noneSignedIn,
  usedUpLine,
} from '../../../../../../../shared/index.ts';
import type { AgentsShape } from '../shape.ts';

export const NOT_SAID = 'It hasn’t said yet how it is.';

type Seen = Pick<InstanceOf<typeof AgentsShape>, 'data'>;

export const agentsHere = (seen: Seen) => agentsSeen(seen) ?? [];

export const isSignedIn = (seen: Seen, agentId: string) =>
  agentsHere(seen).some(
    (one) =>
      one.agentId === agentId &&
      one.signIn === null &&
      one.status?._tag === 'Ready',
  );

export const connectedLine = (
  seen: Pick<InstanceOf<typeof AgentsShape>, 'data' | 'model'>,
) => {
  const { connected } = seen.model;
  const one = agentsHere(seen).find(({ agentId }) => agentId === connected);
  return one === undefined ? null : `${one.name} is connected`;
};

export const claudeCodeWork = ({ data }: Seen) => {
  const read = data.agents.value;
  return read._tag === 'Pending' ? null : (read.value?.claudeCode ?? null);
};

export const providersThere = ({
  data,
  model,
}: Pick<InstanceOf<typeof AgentsShape>, 'data' | 'model'>) => {
  const read = data.providers.value;
  const known =
    read._tag === 'Pending' ? null : (read.value?.providers ?? null);
  if (known === null)
    return {
      found: null,
      problem: read._tag === 'Failure' ? read.error.message : null,
    };
  const wanted = model.searched.trim().toLowerCase();
  const found = known.filter(({ name }) => name.toLowerCase().includes(wanted));
  return { found, problem: null };
};

export const providerName = ({ provider, name }: AgentSeen) =>
  MAIN_PROVIDERS.find(({ id }) => id === provider)?.name ?? name;

const saidOfReady = (
  { usage }: AgentSeen,
  {
    account,
    plan,
  }: { readonly account: string | null; readonly plan: string | null },
  now: number,
) => {
  const usedUp = usedUpLine(usage, now);
  if (usedUp !== null) return usedUp;
  const left = leftLine(usage, now);
  const said = [left === null ? account : null, plan, left].filter(
    (one) => one !== null,
  );
  return said.length === 0 ? 'Signed in' : said.join(' · ');
};

export const agentLine = (agent: AgentSeen, isHere: boolean, now: number) => {
  const { status, signIn } = agent;
  if (isHere && signIn !== null && signIn._tag !== 'Failed')
    return 'Signing in…';
  if (status === null) return isHere ? 'Checking…' : NOT_SAID;
  switch (status._tag) {
    case 'Missing':
      return 'Not installed';
    case 'Outdated':
      return 'Needs an update';
    case 'SignedOut':
      return 'Sign in needed';
    case 'Failed':
      return `Couldn’t ask it: ${status.why}`;
    case 'Ready':
      return saidOfReady(agent, status, now);
  }
};

export const asksForYou = (agent: AgentSeen, now: number) =>
  isSignedOut(agent) ||
  agent.status?._tag === 'Outdated' ||
  usedUpLine(agent.usage, now) !== null;

export const needsYou = (seen: Seen) => noneSignedIn(agentsHere(seen));

export const mainToAdd = (seen: Seen) =>
  MAIN_PROVIDERS.map(({ id, name }) => ({
    provider: id,
    name: agentsHere(seen).some(({ provider }) => provider === id)
      ? `Another ${name} account`
      : name,
  }));

export const favouritesLine = (seen: Seen, computerId: string) => {
  const favourites = favouritesOn(seen, computerId, agentsHere(seen));
  const first = firstSetup(favourites, agentsHere(seen));
  const model = first?.settings.model ?? null;
  return first === null || model === null
    ? 'Choose the ones you use most'
    : `New chats use ${modelName(first.agent, model)}`;
};
