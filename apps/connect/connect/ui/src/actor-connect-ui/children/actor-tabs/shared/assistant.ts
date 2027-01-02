import { computersSeen } from '../../../shared/index.ts';
import type { Known } from '../../../shared/index.ts';
import type { AssistantPlace, Place } from './place.ts';

type Tabs = Known & {
  readonly model: { readonly assistant: typeof AssistantPlace.Type };
};

const NO_AGENTS: ReadonlyArray<string> = [];

export const isPrimary = (
  known: Known,
  { computerId }: { readonly computerId: string },
) => primaryComputer(known)?.computerId === computerId;

const primaryComputer = (known: Known) => {
  const computers = computersSeen(known);
  return computers.find((one) => one.isPrimary === true) ?? computers[0];
};

export const shownComputer = (tabs: Tabs) => {
  const { computerId } = tabs.model.assistant;
  return (
    computersSeen(tabs).find((one) => one.computerId === computerId) ??
    primaryComputer(tabs) ??
    null
  );
};

export const closedBy = (
  { computerId, chatId }: typeof AssistantPlace.Type,
  to: Place,
) =>
  to._tag === 'Assistant' &&
  to.computerId === computerId &&
  to.chatId === null &&
  to.drawer === null
    ? chatId
    : null;

const isItsPlace = (tabs: Tabs) => {
  const { computerId } = tabs.model.assistant;
  return computerId === null || computerId === shownComputer(tabs)?.computerId;
};

export const shownChat = (tabs: Tabs) =>
  isItsPlace(tabs) ? tabs.model.assistant.chatId : null;

export const isInArchive = (tabs: Tabs) =>
  isItsPlace(tabs) && tabs.model.assistant.inArchive === true;

export const shownAgents = (tabs: Tabs) =>
  isItsPlace(tabs) ? (tabs.model.assistant.agents ?? NO_AGENTS) : NO_AGENTS;

export const shownDrawer = (tabs: Tabs) =>
  isItsPlace(tabs) ? tabs.model.assistant.drawer : null;
