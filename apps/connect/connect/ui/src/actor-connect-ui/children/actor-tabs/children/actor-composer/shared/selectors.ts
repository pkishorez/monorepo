import type { InstanceOf } from '@kestack/kabuki/types';
import type { AgentSeen } from '../../../../../../replica/index.ts';
import {
  agentOf,
  agentsSeen,
  chatOrNotStarted,
  favouritesOn,
  favouritesSeen,
  firstSetup,
  howLine,
  modelUsed,
  there,
} from '../../../shared/index.ts';
import type { ComposerShape } from '../shape.ts';
import { filesNow } from './files.ts';
import { goneModel } from './setup.ts';
import { joined, textOf } from './words.ts';

type Self = InstanceOf<typeof ComposerShape>;

type Now = Pick<Self, 'props' | 'model' | 'data'>;

export const chatNow = ({ props, data }: Pick<Now, 'props' | 'data'>) =>
  props.chatId === null ? null : chatOrNotStarted({ data }, props.chatId);

export const asksNow = (now: Pick<Now, 'props' | 'data'>) =>
  chatNow(now)?.asks ?? [];

export const isChatGone = ({ props, data }: Pick<Now, 'props' | 'data'>) =>
  props.chatId !== null &&
  data.chats.value._tag !== 'Pending' &&
  chatNow({ props, data }) === null;

export const titleNow = (now: Pick<Now, 'props' | 'data'>) =>
  chatNow(now)?.title ?? 'New chat';

const pickedHere = ({ props, model: { picked } }: Now) =>
  picked?.computerId === props.computer.computerId ? picked : null;

export const favouritesHere = (now: Pick<Now, 'props' | 'data'>) =>
  favouritesOn(now, now.props.computer.computerId, agentsSeen(now) ?? []);

const firstHere = (now: Now) =>
  favouritesSeen(now) === null
    ? null
    : firstSetup(favouritesHere(now), agentsSeen(now) ?? []);

export const agentNow = (now: Now): AgentSeen | null => {
  if (now.props.chatId !== null) {
    const chat = chatNow(now);
    return chat === null ? null : agentOf(now, chat.agentId);
  }
  const picked = pickedHere(now);
  return picked === null
    ? (firstHere(now)?.agent ?? null)
    : agentOf(now, picked.agentId);
};

export const settingsNow = (now: Now) =>
  now.props.chatId === null
    ? ((pickedHere(now) ?? firstHere(now))?.settings ?? null)
    : (chatNow(now)?.settings ?? null);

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
    case 'Missing':
      return `${name} isn’t installed on ${computer} yet.`;
    case 'Outdated':
      return `${name} needs an update on ${computer}.`;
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
      why: `The account of this chat was removed from ${computer}. Start a new chat.`,
      fix: null,
    } as const;
  if (isRunning(now)) return null;
  const known = agentsSeen(now);
  if (now.props.chatId === null && there(now.props) !== null) {
    const isLeft = (known?.length ?? 0) > 0;
    if (agent === null && isLeft && pickedHere(now) !== null)
      return {
        why: `The account you picked isn’t on ${computer}.`,
        fix: 'PickAnother',
      } as const;
    const missing =
      agent === null
        ? known === null || isLeft
          ? null
          : `${computer} has no account yet.`
        : notReady(agent, computer);
    if (missing !== null) return { why: missing, fix: 'SetUp' } as const;
  }
  const gone = goneModel(agent, settingsNow(now));
  return gone === null ? null : ({ why: gone, fix: 'PickAnother' } as const);
};

export const canSend = (now: Now) =>
  blockedBy(now) === null &&
  chatNow(now)?.status !== 'Waiting' &&
  (now.props.chatId === null ? agentNow(now) : chatNow(now)) !== null;

export const isListening = ({ state }: Pick<Self, 'state'>) =>
  state._tag === 'Talking';

export const notSent = ({ model, state }: Pick<Self, 'model' | 'state'>) => {
  const said = 'words' in state ? textOf(state.words) : '';
  return joined(model.text, said);
};

export const faceNow = (now: Now & Pick<Self, 'state'>) => {
  const { model, state } = now;
  switch (state._tag) {
    case 'Starting':
    case 'Talking':
    case 'Finishing':
    case 'Rewriting':
    case 'Unwritten':
      return state._tag;
    case 'Still':
      return model.text.trim() === '' && filesNow(now).length === 0
        ? 'Empty'
        : 'Words';
  }
};

export type Face = ReturnType<typeof faceNow>;

export const saidNow = ({ model, state }: Pick<Self, 'model' | 'state'>) => {
  const { words, draft } = 'words' in state ? state : { words: [], draft: [] };
  return {
    sure: joined(model.text, textOf(words)),
    draft: textOf(draft),
  };
};

export const canTalk = (now: Now) => now.props.hasMicrophone && !isClosed(now);

export const isSending = ({ state }: Pick<Self, 'state'>) =>
  state._tag === 'Finishing' && state.next._tag === 'Send';

const SENDABLE: ReadonlyArray<Face> = [
  'Words',
  'Starting',
  'Talking',
  'Finishing',
];

export const hasSend = (now: Now & Pick<Self, 'state'>) =>
  canSend(now) &&
  !isSending(now) &&
  filesNow(now).every(({ problem }) => problem === null) &&
  SENDABLE.includes(faceNow(now));

const isSetupKnown = (now: Now) =>
  agentsSeen(now) !== null &&
  (now.props.chatId !== null || favouritesSeen(now) !== null);

export const modelNow = (now: Now) =>
  isSetupKnown(now) ? modelUsed(agentNow(now), settingsNow(now)) : '…';

export const modelLine = (now: Now) => {
  const model = modelNow(now);
  const agent = agentNow(now);
  const settings = settingsNow(now);
  if (agent === null || settings === null) return model;
  const how = howLine(agent, settings);
  const uses = agent.name === model ? model : `${agent.name}, ${model}`;
  return how === '' ? uses : `${uses} · ${how}`;
};
