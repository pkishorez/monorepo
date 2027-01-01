import { Flow } from '@kestack/kabuki/fake';
import type { InstanceOf } from '@kestack/kabuki/types';
import { hasReached } from '../../../../server/rpc/session/contract/index.ts';
import type { FlowPlace } from '../../../../server/rpc/session/contract/index.ts';
import type {
  ActRow,
  ChoiceGroup,
  FlowMark,
  FlowRow,
  FlowsShape,
  Line,
  NextFlow,
  PartMark,
  PartRow,
  Tab,
} from '../shape.ts';

type Data = Pick<InstanceOf<typeof FlowsShape>, 'model' | 'state'>;

type Listed = NonNullable<Data['model']['listed']>;

type Part = Listed['openings'][number] | Listed['steps'][number];

const NONE: Listed = { flows: [], openings: [], steps: [] };

const listedFlows = ({ model }: Data): Listed => model.listed ?? NONE;

export const isListed = ({ model }: Data): boolean =>
  model.listed !== null && model.notes !== null;

const flowNow = (data: Data) =>
  listedFlows(data).flows.find(({ id }) => id === data.model.flow);

const statesNow = (data: Data) => flowNow(data)?.states ?? [];

export const isComponent = (data: Data): boolean => statesNow(data).length > 0;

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
        one.kind !== 'group' &&
        one.story.length === story.length &&
        one.story.every((id, index) => id === story[index]),
    )?.name ?? 'New flow'
  );
};

export const isPlaying = ({ state }: Data): boolean => state._tag === 'Playing';

export const isPaused = ({ state }: Data): boolean =>
  state._tag === 'Playing' && state.isPaused;

const actsIn = (
  part: Part | undefined,
): ReadonlyArray<Pick<ActRow, 'act' | 'text'>> => {
  if (part === undefined || !('about' in part)) return [];
  return part.do
    .map((text, act) => ({ text, act }))
    .filter(({ act }) => part.waits?.includes(act) !== true)
    .map((one, index) => (index === 0 ? { ...one, act: 0 } : one));
};

const placesIn = (data: Data): ReadonlyArray<FlowPlace> => {
  const parts = isComponent(data) ? [] : storyParts(data);
  return data.model.story.flatMap((_, step) => {
    const acts = actsIn(parts[step]);
    return acts.length === 0
      ? [{ step, act: 0 }]
      : acts.map(({ act }) => ({ step, act }));
  });
};

export const isPlace = (data: Data, { step, act }: FlowPlace): boolean =>
  placesIn(data).some((one) => one.step === step && one.act === act);

const hasPlayed = (data: Data): boolean =>
  isPlaying(data) || data.model.report !== null;

export const hasPassed = ({ model }: Data): boolean =>
  model.report?.ok === true;

export const isCurrent = ({ mark }: Pick<PartRow, 'mark'>): boolean =>
  mark === 'Now' || mark === 'Failed';

export const currentStep = ({ model, state }: Data): number =>
  state._tag === 'Playing'
    ? (state.at?.step ?? state.from)
    : (model.report?.failure?.step ?? model.story.length);

const currentPlace = ({
  model,
  state,
}: Data): { readonly step: number; readonly act: number | null } => {
  if (state._tag === 'Playing')
    return state.at ?? { step: state.from, act: state.fromAct };
  return model.report?.failure ?? { step: model.story.length, act: null };
};

export const isPreparing = ({ state }: Data): boolean =>
  state._tag === 'Playing' &&
  (state.at === null || state.at.isSettingUp === true);

export const isResting = (data: Data): boolean =>
  data.model.isAutoplay &&
  !isPlaying(data) &&
  hasPassed(data) &&
  nextFlow(data) !== null;

const actRows = (data: Data, step: number): ReadonlyArray<ActRow> => {
  const acts = actsIn(storyParts(data)[step]);
  const at = currentPlace(data);
  const { state } = data;
  const isOver =
    state._tag === 'Playing'
      ? state.at?.isDone === true
      : at.step === step && at.act === null;
  const current = acts.findLastIndex(({ act }) =>
    hasReached(at, { step, act }),
  );
  const markAt = (index: number): PartMark => {
    if (!hasPlayed(data) || index > current) return 'None';
    if (index < current || at.step > step || isOver) return 'Done';
    return state._tag === 'Playing' ? 'Now' : 'Failed';
  };
  return acts.map((one, index) => ({ ...one, mark: markAt(index) }));
};

const countIn = (acts: ReadonlyArray<ActRow>): string => {
  const at = acts.findIndex(isCurrent);
  return at === -1 ? `${acts.length}` : `${at + 1} of ${acts.length}`;
};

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

const rowParts = (data: Data): ReadonlyArray<Pick<PartRow, 'name' | 'about'>> =>
  isComponent(data)
    ? statesNow(data).map((name) => ({ name, about: null }))
    : storyParts(data).map((part) => ({
        name: part.name,
        about: partAbout(part),
      }));

export const partRows = (data: Data): ReadonlyArray<PartRow> =>
  rowParts(data).map(({ name, about }, index) => {
    const mark = partMark(data, index);
    const acts = isComponent(data) ? [] : actRows(data, index);
    const id = `step/${data.model.flow ?? ''}/${index}`;
    return {
      id,
      acts,
      count: countIn(acts),
      isOpen: data.model.folds[id] ?? isCurrent({ mark }),
      name,
      about,
      mark,
      why:
        mark === 'Failed' ? (data.model.report?.failure?.reason ?? null) : null,
    };
  });

const shareDone = (data: Data): number => {
  const { state } = data;
  if (isComponent(data)) return 1;
  if (state._tag === 'Playing' && state.at?.isDone) return 1;
  const count = storyParts(data)[currentStep(data)]?.do.length ?? 0;
  return count === 0 ? 0 : actsDone(data, count) / count;
};

export const currentLine = (data: Data): Line => {
  const at = currentStep(data);
  const name = rowParts(data)[at]?.name ?? '';
  const acts = isComponent(data) ? [] : actRows(data, at);
  const act = acts.findLast(({ mark }) => mark !== 'None')?.text ?? null;
  const count = act === null ? null : countIn(acts);
  if (!isPlaying(data))
    return hasPassed(data)
      ? {
          key: 'ended',
          text: 'All done',
          mark: 'Done',
          share: 1,
          act: null,
          count: null,
        }
      : { key: `${at}`, text: name, mark: 'Failed', share: 1, act, count };
  const { state } = data;
  const isDone = state._tag === 'Playing' && state.at?.isDone === true;
  return {
    key: `${at}`,
    text: name,
    mark: isComponent(data) ? 'None' : isDone ? 'Done' : 'Now',
    share: shareDone(data),
    act,
    count,
  };
};

const reachedIn = (
  data: Data,
  place: Pick<FlowPlace, 'step'> & { readonly act: number | null },
) => placesIn(data).findLastIndex((one) => hasReached(place, one));

export const placeBefore = (data: Data): FlowPlace | null => {
  const places = placesIn(data);
  const isOver = !isPlaying(data) && data.model.report?.failure == null;
  const at = isOver ? places.length : reachedIn(data, currentPlace(data));
  return places[at - 1] ?? (isComponent(data) ? (places.at(-1) ?? null) : null);
};

export const placeAfter = (data: Data): FlowPlace | null => {
  const { state } = data;
  const going = state._tag === 'Playing' ? state.until : null;
  const at = reachedIn(data, going ?? currentPlace(data));
  const places = placesIn(data);
  return places[at + 1] ?? (isComponent(data) ? (places[0] ?? null) : null);
};

export const markPlaying = (data: Data) => {
  const at = currentStep(data);
  const total = data.model.story.length;
  return {
    _tag: 'Marked',
    mark: {
      _tag: 'Playing',
      at,
      total,
      done: (at + shareDone(data)) / total,
      isLocked: !isComponent(data),
    },
  } as const;
};

export const flowSaid = (data: Data): string | null => {
  const { report } = data.model;
  const total = data.model.story.length;
  const one = isComponent(data) ? 'state' : 'step';
  if (isPlaying(data))
    return `${isComponent(data) ? '' : 'Step '}${currentStep(data) + 1} of ${total}`;
  if (report === null) return total === 0 ? null : `${total} ${one}s`;
  if (!report.ok) return `Failed at ${one} ${currentStep(data) + 1}`;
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

const shownKinds = { flows: 'flow', states: 'states' } as const;

export const tabOf = (data: Data, id: string): Tab =>
  listedFlows(data).flows.find((one) => one.id === id)?.kind === 'states'
    ? 'states'
    : 'flows';

export const hasHappy = (data: Data): boolean =>
  listedFlows(data).flows.some(({ isHappy }) => isHappy === true);

const isOnlyHappy = ({ model }: Data): boolean =>
  model.isHappyOnly && model.tab === 'flows';

const flowsIn = (data: Data, row: string | null): ReadonlyArray<string> => {
  const listed = listedFlows(data);
  const shown = shownKinds[data.model.tab];
  const isHappyOnly = isOnlyHappy(data);
  const ids = Flow.under(
    listed,
    row === null ? null : flowOfRow(row) || null,
  ).filter((id) =>
    listed.flows.some(
      (one) =>
        one.id === id &&
        one.kind === shown &&
        (!isHappyOnly || one.isHappy === true),
    ),
  );
  return row !== null && isOfChanged(row)
    ? ids.filter((id) => isFlagged(data, id))
    : ids;
};

export const firstIn = (data: Data, row: string): string | undefined => {
  if (!isGroup(data, row)) return flowOfRow(row);
  const ids = flowsIn(data, row);
  return isOfChanged(row)
    ? (ids.find((id) => !isSeen(data, id)) ?? ids[0])
    : ids[0];
};

export const inTab = <Shown extends Data>(data: Shown, tab: Tab): Shown => ({
  ...data,
  model: { ...data.model, tab },
});

export const hasStates = (data: Data): boolean =>
  listedFlows(data).flows.some(({ kind }) => kind === 'states');

export const leftIn = (data: Data): number =>
  flowsIn(data, CHANGED).filter((id) => !isSeen(data, id)).length;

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

const isUnfolded = (data: Data, row: string): boolean =>
  data.model.folds[row] ??
  (data.model.tab === 'states' || (isOnlyHappy(data) && !isOfChanged(row)));

const rowsOf = (data: Data, list: string): ReadonlyArray<FlowRow> => {
  const listed = listedFlows(data);
  const ofChanged = isOfChanged(list);
  return listed.flows.flatMap((one) => {
    const id = `${list}${one.id}`;
    const ids = flowsIn(data, id);
    const isShown = groupsAbove(listed, one.parent).every((above) =>
      isUnfolded(data, `${list}${above}`),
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
      isOpen: isUnfolded(data, id),
      count: ofChanged
        ? ids.filter((flow) => !isSeen(data, flow)).length
        : ids.length,
      states: one.states?.length ?? 0,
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
  const isOpen = isUnfolded(data, CHANGED);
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
      states: 0,
      mark: flowMark(data, ids),
      isSeen: left === 0,
    },
    ...(isOpen ? rowsOf(data, CHANGED) : []),
  ];
};
