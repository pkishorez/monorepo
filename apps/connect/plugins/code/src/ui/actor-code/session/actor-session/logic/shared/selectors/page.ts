import type { InstanceOf } from '@kestack/kabuki/types';
import { keyOf } from '@kestack/connect-plugin/ui';
import {
  FORKS,
  type HarnessCard,
  type Session,
} from '@kestack/connect-plugin-code/api';
import {
  blockLineOf,
  blockOf,
  type Choice,
  fitChoice,
  instancesIn,
  onlineOf,
  placeOf,
} from '../../../../../logic/shared/index.ts';
import type { SessionShape } from '../index.ts';

export type Data = InstanceOf<typeof SessionShape>;

export const sessionOf = ({ data }: Data): Session | null => {
  const result = data.session.value;
  return result._tag === 'Pending' ? null : (result.value?.[0] ?? null);
};

export const isGone = ({ data }: Data) => {
  const result = data.session.value;
  return result._tag !== 'Pending' && (result.value ?? []).length === 0;
};

export const titleOfSession = (data: Data) => {
  const title = sessionOf(data)?.title.trim() ?? '';
  return title === '' ? 'New session' : title;
};

const instanceOf = ({ data, model }: Data) =>
  instancesIn(data.instances.value).find(
    (instance) => keyOf(instance) === model.key,
  ) ?? null;

export const placeOfSession = (data: Data) => {
  const instance = instanceOf(data);
  return instance === null ? data.model.key : placeOf(instance);
};

const projectNameOf = ({ data }: Data, session: Session) => {
  const result = data.projects.value;
  const rows = result._tag === 'Pending' ? [] : (result.value ?? []);
  return rows.find((project) => project.id === session.project)?.name ?? null;
};

export const subtitleOf = (data: Data) => {
  const session = sessionOf(data);
  const place = placeOfSession(data);
  if (session === null) return place;
  return [place, projectNameOf(data, session), session.branch]
    .filter((part): part is string => part !== null && part !== '')
    .join(' · ');
};

const blockOfSession = (data: Data) =>
  blockOf(onlineOf(data.data.instances.value), instanceOf(data));

export const isReachable = (data: Data) => blockOfSession(data) === null;

export const reasonOf = (data: Data) => {
  const block = blockOfSession(data);
  if (block !== null) return blockLineOf(block, placeOfSession(data));
  if (isGone(data)) return 'This Session is gone from its Computer.';
  return null;
};

export const isRunning = (session: Session | null) =>
  session?.state === 'running';

export const canFork = (session: Session | null) =>
  session !== null && FORKS[session.harness];

export const cardsOf = (
  session: Session | null,
  cards: ReadonlyArray<HarnessCard> | null,
): ReadonlyArray<HarnessCard> =>
  (cards ?? []).filter(({ harness }) => harness === session?.harness);

export const choiceOf = (
  session: Session | null,
  picked: Choice | null,
  cards: ReadonlyArray<HarnessCard> | null,
): Choice | null => {
  if (session === null) return null;
  const wanted = picked ?? {
    harness: session.harness,
    model: session.model,
    effort: session.effort,
    permission: session.permission,
  };
  const card = cardsOf(session, cards)[0];
  return card === undefined ? wanted : (fitChoice(wanted, [card]) ?? wanted);
};

export const isOpening = (data: Data) =>
  data.model.window === null &&
  data.model.unopened === null &&
  isReachable(data);

export const isFollowing = (data: Data) =>
  data.model.window !== null && isReachable(data);

export const isListingCards = (data: Data) =>
  data.model.cards === null && isReachable(data);

export const skillsToListOf = (data: Data) => {
  const session = sessionOf(data);
  return session === null || data.model.skills !== null
    ? []
    : [`${session.project}/${session.harness}`];
};

export const pagingOf = ({ model }: Data) =>
  model.paging && model.window?.older != null;
