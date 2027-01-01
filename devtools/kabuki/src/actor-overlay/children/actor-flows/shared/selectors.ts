import { Flow } from '@kestack/kabuki/fake';
import type { InstanceOf } from '@kestack/kabuki/types';
import type {
  ChoiceGroup,
  FlowMark,
  FlowRow,
  FlowsShape,
  NextFlow,
  PartMark,
  PartRow,
} from '../shape.ts';

type Data = Pick<InstanceOf<typeof FlowsShape>, 'model' | 'state'>;

type Listed = NonNullable<Data['model']['listed']>;

type Part = Listed['openings'][number] | Listed['steps'][number];

const NONE: Listed = { flows: [], openings: [], steps: [] };

const listedFlows = ({ model }: Data): Listed => model.listed ?? NONE;

export const isListed = ({ model }: Data): boolean =>
  model.listed !== null && model.notes !== null;

const SHORTEST_SAID = 0.5;

const SEEN_AT_ONCE = 6;

const storyParts = (data: Data): ReadonlyArray<Part> => {
  const { openings, steps } = listedFlows(data);
  return data.model.story.flatMap((id, index) => {
    const from: ReadonlyArray<Part> = index === 0 ? openings : steps;
    return from.find((one) => one.id === id) ?? [];
  });
};

const startsWith = (starts: string | null | undefined) =>
  starts === null || starts === undefined ? null : `Starts with ${starts}`;

const partAbout = (part: Part) =>
  'about' in part ? part.about : startsWith(part.starts);

export const flowStory = (data: Data, id: string): ReadonlyArray<string> =>
  listedFlows(data).flows.find((one) => one.id === id)?.story ?? [];

const following = (data: Data): ReadonlyArray<Part> =>
  Flow.following(listedFlows(data), data.model.story);

export const canGoOnWith = (data: Data, id: string): boolean =>
  following(data).some((one) => one.id === id);

const groupUsing = (listed: Listed, id: string) => {
  const flow = listed.flows.find(({ story }) => story.includes(id));
  return listed.flows.find((one) => one.id === flow?.parent);
};

export const choices = (data: Data): ReadonlyArray<ChoiceGroup> => {
  const listed = listedFlows(data);
  const isFirst = data.model.story.length === 0;
  const all = following(data);
  const isFolding = !isFirst && all.length > SEEN_AT_ONCE;
  const groups = new Map<string, ChoiceGroup>();
  for (const part of all) {
    const from = isFirst ? undefined : groupUsing(listed, part.id);
    const id = `add/${from?.id ?? ''}`;
    groups.set(id, {
      id,
      name: isFirst ? 'How it starts' : (from?.name ?? 'Other'),
      choices: [
        ...(groups.get(id)?.choices ?? []),
        { id: part.id, name: part.name, about: partAbout(part) },
      ],
      isFolding,
      isOpen: !isFolding || data.model.folds[id] === true,
    });
  }
  return [...groups.values()];
};

export const hasFlows = (data: Data): boolean =>
  listedFlows(data).openings.length > 0;

export const isInFlow = ({ model }: Pick<Data, 'model'>): boolean =>
  model.story.length > 0 || model.isAdding;

export const isOwn = ({ model }: Pick<Data, 'model'>): boolean =>
  isInFlow({ model }) && model.flow === null;

export const flowName = (data: Data): string => {
  const { story } = data.model;
  return (
    listedFlows(data).flows.find(
      (one) =>
        one.kind === 'flow' &&
        one.story.length === story.length &&
        one.story.every((id, index) => id === story[index]),
    )?.name ?? 'New flow'
  );
};

export const isPlaying = ({ state }: Data): boolean => state._tag === 'Playing';

export const isPaused = ({ state }: Data): boolean =>
  state._tag === 'Playing' && state.isPaused;

export const isStep = ({ model }: Data, at: number): boolean =>
  model.story[at] !== undefined;

const hasPlayed = (data: Data): boolean =>
  isPlaying(data) || data.model.report !== null;

export const hasPassed = ({ model }: Data): boolean =>
  model.report?.ok === true;

export const isCurrent = ({ mark }: Pick<PartRow, 'mark'>): boolean =>
  mark === 'Now' || mark === 'Failed';

const currentStep = ({ model, state }: Data): number =>
  state._tag === 'Playing'
    ? (state.at?.step ?? state.from)
    : (model.report?.failure?.step ?? model.story.length);

const partMark = (data: Data, index: number): PartMark => {
  if (!hasPlayed(data)) return 'None';
  const at = currentStep(data);
  if (index !== at) return index < at ? 'Done' : 'None';
  return isPlaying(data) ? 'Now' : 'Failed';
};

const actsDone = ({ state }: Data, count: number): number => {
  if (state._tag !== 'Playing' || state.at === null || state.at.step === 0)
    return 0;
  return state.at.act ?? count;
};

export const partRows = (data: Data): ReadonlyArray<PartRow> =>
  storyParts(data).map((part, index) => {
    const mark = partMark(data, index);
    return {
      name: part.name,
      about: partAbout(part),
      mark,
      why:
        mark === 'Failed' ? (data.model.report?.failure?.reason ?? null) : null,
    };
  });

export const markPlaying = (data: Data) => {
  const at = currentStep(data);
  const total = data.model.story.length;
  const count = storyParts(data)[at]?.do.length ?? 0;
  const share = count === 0 ? 0 : actsDone(data, count) / count;
  return {
    _tag: 'Marked',
    mark: { _tag: 'Playing', at, total, done: (at + share) / total },
  } as const;
};

export const flowSaid = (data: Data): string | null => {
  const { report, story } = data.model;
  const parts = storyParts(data);
  if (isPlaying(data))
    return `Step ${currentStep(data) + 1} of ${story.length}`;
  if (report === null)
    return parts[0] === undefined ? null : partAbout(parts[0]);
  if (!report.ok) return `Failed at step ${currentStep(data) + 1}`;
  const seconds = report.steps.findLast(({ to }) => to !== null)?.to ?? 0;
  return seconds < SHORTEST_SAID
    ? 'Passed'
    : `Passed · ${Math.round(seconds)} s`;
};

export const CHANGED = 'changed:';

const isOfChanged = (row: string) => row.startsWith(CHANGED);

export const flowOfRow = (row: string): string =>
  isOfChanged(row) ? row.slice(CHANGED.length) : row;

export const listOfRow = (row: string): string | null =>
  isOfChanged(row) ? CHANGED : null;

export const isFlagged = ({ model }: Data, id: string): boolean =>
  model.notes?.flagged?.flows.includes(id) === true;

const isSeen = ({ model }: Data, id: string): boolean =>
  model.seen.includes(id);

const flowsIn = (data: Data, row: string | null): ReadonlyArray<string> => {
  const ids = Flow.under(
    listedFlows(data),
    row === null ? null : flowOfRow(row) || null,
  );
  return row !== null && isOfChanged(row)
    ? ids.filter((id) => isFlagged(data, id))
    : ids;
};

export const firstIn = (data: Data, row: string): string | undefined => {
  const ids = flowsIn(data, row);
  return isOfChanged(row)
    ? (ids.find((id) => !isSeen(data, id)) ?? ids[0])
    : ids[0];
};

export const isGroup = (data: Data, row: string): boolean =>
  flowStory(data, flowOfRow(row)).length === 0;

export const nextFlow = (data: Data): NextFlow | null => {
  const { flow, within } = data.model;
  if (flow === null) return null;
  const ids = flowsIn(data, within);
  const id = ids[ids.indexOf(flow) + 1];
  const next = listedFlows(data).flows.find((one) => one.id === id);
  return next === undefined ? null : { id: next.id, name: next.name };
};

export const placeInList = (data: Data): string | null => {
  const { flow, within } = data.model;
  if (flow === null) return null;
  const ids = flowsIn(data, within);
  return `${ids.indexOf(flow) + 1} of ${ids.length}`;
};

const flowWhy = (
  { results, notes }: Data['model'],
  id: string,
): string | null | undefined => {
  const here = results[id];
  return here === undefined
    ? notes?.tested[id]
    : (here.failure?.reason ?? null);
};

const flowMark = ({ model }: Data, ids: ReadonlyArray<string>): FlowMark => {
  const known = ids.flatMap((id) => {
    const why = flowWhy(model, id);
    return why === undefined ? [] : [why];
  });
  if (known.some((why) => why !== null)) return 'Failed';
  return known.length > 0 && known.length === ids.length ? 'Passed' : 'None';
};

const groupsAbove = (
  { flows }: Pick<Listed, 'flows'>,
  parent: string | null,
): ReadonlyArray<string> => {
  const group = flows.find(({ id }) => id === parent);
  return group === undefined
    ? []
    : [...groupsAbove({ flows }, group.parent), group.id];
};

const rowsOf = (data: Data, list: string): ReadonlyArray<FlowRow> => {
  const listed = listedFlows(data);
  const ofChanged = isOfChanged(list);
  return listed.flows.flatMap((one) => {
    const id = `${list}${one.id}`;
    const ids = flowsIn(data, id);
    const isShown = groupsAbove(listed, one.parent).every(
      (above) => data.model.folds[`${list}${above}`] === true,
    );
    if (ids.length === 0 || !isShown) return [];
    const isGroup = one.kind === 'group';
    const isAllSeen = ids.every((flow) => isSeen(data, flow));
    return {
      id,
      name: one.name,
      why: isGroup ? null : (flowWhy(data.model, one.id) ?? null),
      depth: ofChanged ? one.depth + 1 : one.depth,
      isGroup,
      isOpen: data.model.folds[id] === true,
      count: ofChanged
        ? ids.filter((flow) => !isSeen(data, flow)).length
        : ids.length,
      mark: flowMark(data, ids),
      isSeen: ofChanged ? isAllSeen : null,
    };
  });
};

export const flowRows = (data: Data): ReadonlyArray<FlowRow> =>
  rowsOf(data, '');

export const changedRows = (data: Data): ReadonlyArray<FlowRow> => {
  const ids = flowsIn(data, CHANGED);
  if (ids.length === 0) return [];
  const isOpen = data.model.folds[CHANGED] === true;
  const left = ids.filter((id) => !isSeen(data, id)).length;
  return [
    {
      id: CHANGED,
      name: 'Changed',
      why: null,
      depth: 0,
      isGroup: true,
      isOpen,
      count: left,
      mark: flowMark(data, ids),
      isSeen: left === 0,
    },
    ...(isOpen ? rowsOf(data, CHANGED) : []),
  ];
};
