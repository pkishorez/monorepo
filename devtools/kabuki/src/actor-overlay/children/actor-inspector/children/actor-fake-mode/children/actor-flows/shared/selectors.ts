import { Flow } from '@kestack/kabuki/fake';
import type { InstanceOf } from '@kestack/kabuki/types';
import type {
  ActRow,
  ChoiceRow,
  FlowMark,
  FlowRow,
  FlowsShape,
  Lane,
  PartMark,
  PartRow,
} from '../shape.ts';

type Data = Pick<InstanceOf<typeof FlowsShape>, 'model' | 'state' | 'props'>;

type Listed = NonNullable<Data['props']>['listed'];

type Part = Listed['openings'][number] | Listed['steps'][number];

const NONE: Listed = { flows: [], openings: [], steps: [] };

const listedOf = ({ props }: Data): Listed => props?.listed ?? NONE;

const SHORTEST_SAID = 0.5;

const lasts = (seconds: number): string =>
  `${seconds < 10 ? Math.round(seconds * 10) / 10 : Math.round(seconds)} s`;

const partsOf = (data: Data): ReadonlyArray<Part> => {
  const { openings, steps } = listedOf(data);
  return data.model.story.flatMap((id, index) => {
    const from: ReadonlyArray<Part> = index === 0 ? openings : steps;
    return from.find((one) => one.id === id) ?? [];
  });
};

const factsIn = (part: Part | undefined) => ({
  gives: part?.gives ?? [],
  ends: part !== undefined && 'ends' in part ? part.ends : [],
});

export const storyOf = (data: Data, id: string): ReadonlyArray<string> =>
  listedOf(data).flows.find((one) => one.id === id)?.story ?? [];

const following = (data: Data): ReadonlyArray<Part> =>
  Flow.following(listedOf(data), data.model.story);

export const canGoOnWith = (data: Data, id: string): boolean =>
  following(data).some((one) => one.id === id);

const lengthOf = ({ do: acts }: Part): string | null => {
  const seconds = acts.reduce((sum, act) => sum + (act.seconds ?? 0), 0);
  return seconds === 0 ? null : lasts(seconds);
};

const choiceOf = (part: Part): ChoiceRow => ({
  id: part.id,
  name: part.name,
  length: lengthOf(part),
});

export const openings = (data: Data): ReadonlyArray<ChoiceRow> =>
  listedOf(data).openings.map(choiceOf);

export const choices = (data: Data): ReadonlyArray<ChoiceRow> =>
  following(data).map(choiceOf);

export const isBusy = ({ state }: Data): boolean => state._tag !== 'Idle';

export const isPlaying = ({ state }: Data): boolean => state._tag === 'Playing';

export const isPaused = ({ state }: Data): boolean =>
  state._tag === 'Playing' && state.isPaused;

const markOf = ({ model, state }: Data, index: number): PartMark => {
  if (state._tag === 'Playing') {
    const at = state.at?.step ?? 0;
    return index < at ? 'Done' : index === at ? 'Now' : 'None';
  }
  const { report } = model;
  if (report === null) return 'None';
  if (report.failure?.step === index) return 'Failed';
  return report.steps[index]?.ok === true ? 'Done' : 'None';
};

const actMarkOf = (
  data: Data,
  index: number,
  act: number,
  count: number,
): PartMark => {
  const mark = markOf(data, index);
  const { model, state } = data;
  const now =
    (mark === 'Now' && state._tag === 'Playing' && state.at !== null
      ? state.at.act
      : mark === 'Failed'
        ? model.report?.failure?.act
        : null) ?? (mark === 'None' ? -1 : count);
  if (mark === 'None' || act > now) return 'None';
  return act < now || mark === 'Done' ? 'Done' : mark;
};

interface Meanwhile {
  readonly fact: string;
  readonly from: number;
  readonly to: number;
}

const meanwhiles = (parts: ReadonlyArray<Part>): ReadonlyArray<Meanwhile> =>
  parts.flatMap((part, from) =>
    factsIn(part).gives.flatMap((fact) => {
      const after = parts
        .slice(from + 1)
        .findIndex((later) => factsIn(later).ends.includes(fact));
      return after === -1 ? [] : [{ fact, from, to: from + 1 + after }];
    }),
  );

const inLanes = (
  all: ReadonlyArray<Meanwhile>,
): ReadonlyArray<ReadonlyArray<Meanwhile>> => {
  const lanes: Array<Array<Meanwhile>> = [];
  for (const one of all) {
    const free = lanes.find((lane) => (lane.at(-1)?.to ?? -1) <= one.from);
    if (free === undefined) lanes.push([one]);
    else free.push(one);
  }
  return lanes;
};

const laneAt = (lane: ReadonlyArray<Meanwhile>, index: number): Lane | null => {
  if (lane.some(({ from }) => from === index)) return 'Starts';
  if (lane.some(({ to }) => to === index)) return 'Ends';
  return lane.some(({ from, to }) => from < index && index < to)
    ? 'Runs'
    : null;
};

export const partRows = (data: Data): ReadonlyArray<PartRow> => {
  const parts = partsOf(data);
  const behind = meanwhiles(parts);
  const lanes = inLanes(behind);
  const { report, open } = data.model;
  return parts.map((part, index) => {
    const mark = markOf(data, index);
    const played = isPlaying(data) ? undefined : report?.steps[index];
    const took =
      played?.ok === true && played.from !== null && played.to !== null
        ? played.to - played.from
        : 0;
    return {
      id: part.id,
      name: part.name,
      mark,
      took: took >= SHORTEST_SAID ? lasts(took) : null,
      why: mark === 'Failed' ? (report?.failure?.reason ?? null) : null,
      acts:
        mark === 'Now' || open === index
          ? part.do.map(({ label, by }, act): ActRow => ({
              says: label,
              by,
              mark: actMarkOf(data, index, act, part.do.length),
            }))
          : null,
      lanes: lanes.map((lane) => laneAt(lane, index)),
      meanwhile: behind.find(({ from }) => from === index)?.fact ?? null,
    };
  });
};

export const endSaid = ({ model }: Data): string | null => {
  const { report } = model;
  if (report === null) return null;
  const seconds = report.steps.findLast(({ to }) => to !== null)?.to ?? 0;
  if (!report.ok) return 'It stopped on the way';
  return seconds < SHORTEST_SAID
    ? 'Played to the end'
    : `Played to the end, ${lasts(seconds)} in the app`;
};

const flowMarkOf = (
  { model, state }: Data,
  ids: ReadonlyArray<string>,
): FlowMark => {
  if (state._tag === 'Checking' && ids.includes(state.id)) return 'Checking';
  const known = ids.flatMap((id) => model.results[id] ?? []);
  if (known.some(({ ok }) => !ok)) return 'Failed';
  return known.length > 0 && known.length === ids.length ? 'Passed' : 'None';
};

export const flowRows = (data: Data): ReadonlyArray<FlowRow> => {
  const { flows } = listedOf(data);
  const isOpen = (id: string) => data.model.folds[id] ?? !id.includes('/');
  const isShown = (parent: string | null): boolean =>
    parent === null ||
    (isOpen(parent) &&
      isShown(flows.find(({ id }) => id === parent)?.parent ?? null));
  return flows
    .filter(({ parent }) => isShown(parent))
    .map(({ id, name, about, depth, kind }) => {
      const ids = Flow.under({ flows }, id);
      const mark = flowMarkOf(data, ids);
      return {
        id,
        name,
        about,
        depth,
        isGroup: kind === 'group',
        isOpen: isOpen(id),
        count: ids.length,
        mark,
        why:
          kind === 'flow'
            ? (data.model.results[id]?.failure?.reason ?? null)
            : null,
      };
    });
};

export const checkedSaid = ({ model, state }: Data): string | null => {
  const results = Object.values(model.results);
  if (state._tag === 'Checking')
    return `${results.length} of ${results.length + 1 + state.next.length} checked`;
  if (results.length === 0) return null;
  const failed = results.filter(({ ok }) => !ok).length;
  return failed === 0
    ? `${results.length} passed`
    : `${failed} failed, ${results.length - failed} passed`;
};
