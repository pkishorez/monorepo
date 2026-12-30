import type { InstanceOf } from '@kestack/kabuki/types';
import { AgentSeen } from '../../../../../../../../../../replica/index.ts';
import {
  firstNeedsSignIn,
  isSignedOut,
} from '../../../../../../../shared/index.ts';
import type { AgentsShape } from '../shape.ts';
import { leftLine, usedUpLine } from './usage.ts';

export const NOT_SAID = 'It hasn’t said yet how it is.';

const SAME_AS_AUTOMATIC = 'default';

type Seen = Pick<InstanceOf<typeof AgentsShape>, 'data'>;

export const agentsSeen = ({ data }: Seen) => {
  const read = data.agents.value;
  return read._tag === 'Pending' ? null : read.value;
};

export const agentAt = (seen: Seen, agentId: string) =>
  agentsSeen(seen)?.agents.find((agent) => agent.agentId === agentId) ?? null;

const saidOfReady = (
  { kind, usage }: AgentSeen,
  {
    account,
    plan,
  }: { readonly account: string | null; readonly plan: string | null },
  now: number,
) => {
  const usedUp = usedUpLine(usage, now);
  if (usedUp !== null) return usedUp;
  const left = leftLine(usage);
  const said = [left === null ? account : null, plan, left].filter(
    (one) => one !== null,
  );
  return said.length === 0 ? `${kind}, signed in` : said.join(' · ');
};

export const agentLine = (agent: AgentSeen, isHere: boolean, now: number) => {
  const { status, signIn } = agent;
  if (isHere && signIn !== null && signIn._tag !== 'Failed')
    return 'Signing in…';
  if (status === null) return isHere ? 'Checking…' : NOT_SAID;
  switch (status._tag) {
    case 'NotInstalled':
      return 'Not installed';
    case 'SignedOut':
      return 'Sign in needed';
    case 'Failed':
      return `Couldn’t ask it: ${status.why}`;
    case 'Ready':
      return saidOfReady(agent, status, now);
  }
};

export const asksForYou = (agent: AgentSeen, now: number) =>
  isSignedOut(agent) || usedUpLine(agent.usage, now) !== null;

export const needsYou = (seen: Seen) =>
  firstNeedsSignIn(agentsSeen(seen)?.agents ?? []);

const ONE_ONLY = 'Antigravity';

export const kindsToAdd = (seen: Seen) =>
  AgentSeen.fields.kind.literals
    .map((kind) => ({
      kind,
      isAnother:
        agentsSeen(seen)?.agents.some((agent) => agent.kind === kind) === true,
    }))
    .filter(({ kind, isAnother }) => kind !== ONE_ONLY || !isAnother);

export const hasOwnFolder = ({ kind }: AgentSeen) => kind !== ONE_ONLY;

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

const VERSION = /\d+(\.\d+)*/;

const familyOf = (name: string) => name.replace(VERSION, '').trim();

const newest = new Intl.Collator('en', { numeric: true });

export const modelsByAge = (agent: AgentSeen) => {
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

const effortsWith = (agent: AgentSeen, model: string | null) =>
  models(agent).find(({ id, isRecommended }) =>
    model === null ? isRecommended : id === model,
  )?.efforts ?? [];

export const effortsOf = (agent: AgentSeen) => effortsWith(agent, agent.model);

export const toModel = (agent: AgentSeen, model: string | null) =>
  agent.effort === null || effortsWith(agent, model).includes(agent.effort)
    ? { model }
    : { model, effort: null };
