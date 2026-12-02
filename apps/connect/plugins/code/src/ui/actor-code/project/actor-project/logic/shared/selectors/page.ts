import type { InstanceOf } from '@kestack/kabuki/types';
import { keyOf } from '@kestack/connect/plugin/ui';
import type { HarnessCard } from '@kestack/connect-plugin-code/api';
import {
  blockOf,
  type Chosen,
  CHOSEN_LAST,
  fitChoice,
  instancesIn,
  onlineOf,
  placeOf,
} from '../../../../../logic/shared/index.ts';
import type { ProjectShape } from '../index.ts';

export type Data = InstanceOf<typeof ProjectShape>;

type Result<R> = {
  readonly _tag: string;
  readonly value?: ReadonlyArray<R> | null;
};

const rowsIn = <R>(result: Result<R>): ReadonlyArray<R> =>
  result._tag === 'Pending' ? [] : (result.value ?? []);

const instanceOf = ({ data, model }: Data) =>
  instancesIn(data.instances.value).find(
    (instance) => keyOf(instance) === model.key,
  ) ?? null;

export const placeOfProject = (data: Data) => {
  const instance = instanceOf(data);
  return instance === null ? data.model.key : placeOf(instance);
};

export const projectOf = ({ data }: Data) => {
  const result = data.project.value;
  return result._tag === 'Pending' ? null : (result.value?.[0] ?? null);
};

export const blockOfProject = (data: Data) =>
  blockOf(onlineOf(data.data.instances.value), instanceOf(data));

export const harnessesPropsOf = (data: Data) => ({
  place: placeOfProject(data),
  writable: blockOfProject(data) === null,
});

export const enabledOf = ({ model }: Data): ReadonlyArray<HarnessCard> =>
  (model.cards ?? []).filter((card) => card.enabled);

export const isListingCards = ({ model }: Data) =>
  model.cards === null && model.unlisted === null;

export const noneEnabled = (data: Data) =>
  data.model.cards !== null && enabledOf(data).length === 0;

export const isCardsLive = (data: Data) =>
  data.model.unlisted === null && blockOfProject(data) === null;

export const isReadingBranches = (data: Data) =>
  data.model.reading && blockOfProject(data) === null;

export const choiceOf = (data: Data) => {
  const chosen = rowsIn<Chosen>(data.data.chosen.value);
  const remembered =
    chosen.find(({ id }) => id === chosenIdOf(data)) ??
    chosen.find(({ id }) => id === CHOSEN_LAST) ??
    null;
  return fitChoice(remembered, enabledOf(data));
};

export const chosenIdOf = ({ model }: Data) => `${model.key}/${model.project}`;

export const skillsToListOf = (data: Data) => {
  const harness = choiceOf(data)?.harness;
  return harness === undefined || data.model.skills[harness] !== undefined
    ? []
    : [harness];
};

export const skillsOf = (data: Data) => {
  const harness = choiceOf(data)?.harness;
  return harness === undefined ? null : (data.model.skills[harness] ?? null);
};

const titleOf = (data: Data, id: string) => {
  const found = rowsIn<{ id: string; title: string }>(
    data.data.sessions.value,
  ).find((session) => session.id === id);
  const title = found?.title.trim() ?? '';
  return title === '' ? 'New session' : title;
};

export const titlesOf = (data: Data, ids: ReadonlyArray<string>) =>
  ids.map((id) => titleOf(data, id));
