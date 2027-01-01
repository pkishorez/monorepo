import { firstSettings } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type { InstanceOf } from '@kestack/kabuki/types';
import type { AgentSeen } from '../../../../../../replica/index.ts';
import {
  agentOf,
  agentsSeen,
  chatSeen,
  chatsSeen,
  setupLine,
  shortSetup,
  there,
} from '../../../shared/index.ts';
import type { ComposerShape } from '../shape.ts';
import { goneModel } from './setup.ts';
import { joined, textOf } from './words.ts';

type Self = InstanceOf<typeof ComposerShape>;

type Now = Pick<Self, 'props' | 'model' | 'data'>;

export const chatNow = ({ props, data }: Pick<Now, 'props' | 'data'>) =>
  props.chatId === null ? null : chatSeen({ data }, props.chatId);

export const isChatGone = ({ props, data }: Pick<Now, 'props' | 'data'>) =>
  props.chatId !== null &&
  data.chats.value._tag !== 'Pending' &&
  chatNow({ props, data }) === null;

export const titleNow = (now: Pick<Now, 'props' | 'data'>) =>
  chatNow(now)?.title ?? 'New chat';

const pickedHere = ({ props, model: { picked } }: Now) =>
  picked?.computerId === props.computer.computerId ? picked : null;

export const agentNow = (now: Now): AgentSeen | null => {
  if (now.props.chatId !== null) {
    const chat = chatNow(now);
    return chat === null ? null : agentOf(now, chat.agentId);
  }
  const agents = agentsSeen(now) ?? [];
  return (
    agents.find(({ agentId }) => agentId === pickedHere(now)?.agentId) ??
    agents.find(({ isFirst }) => isFirst) ??
    agents[0] ??
    null
  );
};

export const settingsNow = (now: Now) => {
  if (now.props.chatId !== null) return chatNow(now)?.settings ?? null;
  const agent = agentNow(now);
  if (agent === null) return null;
  const picked = pickedHere(now);
  return picked?.agentId === agent.agentId &&
    picked.settings._tag === agent.kind
    ? picked.settings
    : firstSettings(agent);
};

export const withoutNow = (now: Now): ReadonlyArray<string> =>
  now.props.chatId === null ? now.model.without : (chatNow(now)?.without ?? []);

const isRunning = (now: Now) => {
  const status = chatNow(now)?.status;
  return status !== undefined && status !== 'Resting';
};

export const isClosed = (now: Now) =>
  chatNow(now) !== null && agentsSeen(now) !== null && agentNow(now) === null;

const notReady = ({ name, status }: AgentSeen, computer: string) => {
  switch (status?._tag) {
    case undefined:
    case 'Ready':
      return null;
    case 'NotInstalled':
      return `${name} isn’t installed on ${computer} yet.`;
    case 'SignedOut':
      return `${name} isn’t signed in on ${computer}.`;
    case 'Failed':
      return `${name} doesn’t answer on ${computer}.`;
  }
};

export const blockedBy = (now: Now) => {
  const computer = now.props.computer.name;
  const agent = agentNow(now);
  if (isClosed(now))
    return {
      why: `The agent of this chat was removed from ${computer}. Start a new chat.`,
      fix: null,
    } as const;
  if (isRunning(now)) return null;
  if (now.props.chatId === null && there(now.props) !== null) {
    const missing =
      agent === null
        ? agentsSeen(now) === null
          ? null
          : `${computer} has no agent yet.`
        : notReady(agent, computer);
    if (missing !== null) return { why: missing, fix: 'SetUp' } as const;
  }
  const gone = goneModel(agent, settingsNow(now));
  return gone === null ? null : ({ why: gone, fix: 'PickAnother' } as const);
};

export const canSend = (now: Now) =>
  there(now.props) !== null &&
  blockedBy(now) === null &&
  chatNow(now)?.status !== 'Waiting' &&
  (now.props.chatId === null ? agentNow(now) : chatNow(now)) !== null;

export const unsentHere = ({ props, model }: Pick<Now, 'props' | 'model'>) =>
  model.unsent.filter(
    ({ computerId }) => computerId === props.computer.computerId,
  );

export const nowThere = (now: Now) => {
  const there = chatsSeen(now)
    .filter(({ $sync }) => $sync.status === 'synced')
    .flatMap(({ prompts }) => prompts.map(({ promptId }) => promptId));
  return now.model.unsent
    .map(({ promptId }) => promptId)
    .filter((promptId) => there.includes(promptId));
};

export const isListening = ({ state }: Pick<Self, 'state'>) =>
  state._tag === 'Talking';

export const notSent = ({ model, state }: Pick<Self, 'model' | 'state'>) => {
  const said = state._tag === 'Still' ? '' : textOf(state.words);
  return joined(model.text, said) || (model.unsent[0]?.text ?? '');
};

export const faceNow = ({ model, state }: Pick<Self, 'model' | 'state'>) => {
  switch (state._tag) {
    case 'Talking':
    case 'Finishing':
    case 'Rewriting':
    case 'Unwritten':
      return state._tag;
    case 'Still':
      return model.text.trim() === '' ? 'Empty' : 'Words';
  }
};

export type Face = ReturnType<typeof faceNow>;

export const saidNow = ({ model, state }: Pick<Self, 'model' | 'state'>) => {
  const { words, draft } =
    state._tag === 'Still' ? { words: [], draft: [] } : state;
  return {
    sure: joined(model.text, textOf(words)),
    draft: textOf(draft),
  };
};

export const canTalk = (now: Now) => now.props.hasMicrophone && !isClosed(now);

export const isSending = ({ state }: Pick<Self, 'state'>) =>
  state._tag === 'Finishing' && state.next._tag === 'Send';

const SENDABLE: ReadonlyArray<Face> = ['Words', 'Talking', 'Finishing'];

export const hasSend = (now: Now & Pick<Self, 'state'>) =>
  canSend(now) && !isSending(now) && SENDABLE.includes(faceNow(now));

const isAgentKnown = (now: Now) =>
  agentNow(now) !== null || agentsSeen(now) !== null;

export const modelLine = (now: Now) =>
  isAgentKnown(now) ? setupLine(agentNow(now), settingsNow(now)) : '…';

export const modelNow = (now: Now) =>
  isAgentKnown(now) ? shortSetup(agentNow(now), settingsNow(now)) : '…';

export const appsNow = (now: Now) => {
  const without = withoutNow(now);
  return now.props.apps.map((app) => ({
    ...app,
    isOn: !without.includes(app.id),
  }));
};
