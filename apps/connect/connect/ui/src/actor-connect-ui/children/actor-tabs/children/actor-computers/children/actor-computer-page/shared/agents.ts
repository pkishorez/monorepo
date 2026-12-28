import type { InstanceOf } from '@kestack/kabuki/types';
import type { AgentSeen } from '../../../../../../../../replica/index.ts';
import type { ComputerPageShape } from '../shape.ts';

export const NOT_SAID = 'It hasn’t said yet how it is.';

const SAME_AS_AUTOMATIC = 'default';

type Seen = Pick<InstanceOf<typeof ComputerPageShape>, 'data'>;

export const agentsSeen = ({ data }: Seen) => {
  const read = data.agents.value;
  return read._tag === 'Pending' ? null : read.value;
};

export const agentAt = (seen: Seen, agentId: string) =>
  agentsSeen(seen)?.agents.find((agent) => agent.agentId === agentId) ?? null;

export const agentLine = (
  { kind, status, isChecking }: AgentSeen,
  isHere: boolean,
) => {
  if (isHere && isChecking) return 'Checking…';
  if (status === null) return isHere ? 'Checking…' : NOT_SAID;
  switch (status._tag) {
    case 'NotInstalled':
      return 'Not installed';
    case 'SignedOut':
      return 'Sign in needed';
    case 'Failed':
      return `Couldn’t ask it: ${status.why}`;
    case 'Ready': {
      const said = [status.account, status.plan].filter((one) => one !== null);
      return said.length === 0 ? `${kind}, signed in` : said.join(' · ');
    }
  }
};

export const nameFor = (folder: string, kind: AgentSeen['kind']) => {
  const last = folder.split('/').at(-1) ?? '';
  const words = last
    .replace(/^\.+/, '')
    .split(/[-_\s]+/)
    .filter(Boolean);
  const own = words.filter((word) => word.toLowerCase() !== kind.toLowerCase());
  return [kind, ...own].join(' ');
};

export const shortPath = (path: string, userHome: string) =>
  path === userHome || path.startsWith(`${userHome}/`)
    ? `~${path.slice(userHome.length)}`
    : path;

const models = ({ status }: AgentSeen) =>
  status?._tag === 'Ready' ? status.models : [];

export const modelsToChoose = (agent: AgentSeen) =>
  models(agent).filter(({ id }) => id !== SAME_AS_AUTOMATIC);

const effortsWith = (agent: AgentSeen, model: string | null) =>
  models(agent).find(({ id, isRecommended }) =>
    model === null ? isRecommended : id === model,
  )?.efforts ?? [];

export const effortsOf = (agent: AgentSeen) => effortsWith(agent, agent.model);

export const toModel = (agent: AgentSeen, model: string | null) =>
  agent.effort === null || effortsWith(agent, model).includes(agent.effort)
    ? { model }
    : { model, effort: null };
