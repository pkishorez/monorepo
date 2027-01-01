import { Flow } from '@kestack/kabuki/fake';
import type { InstanceOf } from '@kestack/kabuki/types';
import type {
  ActRow,
  Beside,
  Changed,
  ChangedGroup,
  ChoiceGroup,
  FlowMark,
  FlowRow,
  FlowsShape,
  PartMark,
  PartRow,
} from '../shape.ts';

type Data = Pick<InstanceOf<typeof FlowsShape>, 'model' | 'state' | 'props'>;

type Listed = NonNullable<Data['model']['listed']>;

type Part = Listed['openings'][number] | Listed['steps'][number];

const NONE: Listed = { flows: [], openings: [], steps: [] };

const listedFlows = ({ model }: Data): Listed => model.listed ?? NONE;

export const isListed = ({ model }: Data): boolean => model.listed !== null;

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

const flowStarts = ({ openings }: Listed, { story }: Listed['flows'][number]) =>
  startsWith(openings.find(({ id }) => id === story[0])?.starts);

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

export const isInFlow = ({ model }: Data): boolean =>
  model.story.length > 0 || model.isAdding;

export const isOwn = ({ model }: Data): boolean =>
  model.isOwn || model.isAdding;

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

export const isBusy = ({ state }: Data): boolean => state._tag !== 'Idle';

export const isPlaying = ({ state }: Data): boolean => state._tag === 'Playing';

export const isPaused = ({ state }: Data): boolean =>
  state._tag === 'Playing' && state.isPaused;

export const isStep = ({ model }: Data, at: number): boolean =>
  model.story[at] !== undefined;

export const isShowingTimeline = (data: Data): boolean =>
  isPlaying(data) || data.model.report !== null;

export const isStrip = (data: Data): boolean =>
  data.props?.isCard === true &&
  isShowingTimeline(data) &&
  !data.model.isSpread;

export const isCurrent = ({ mark }: Pick<PartRow, 'mark'>): boolean =>
  mark === 'Now' || mark === 'Failed';

const currentStep = ({ model, state }: Data): number =>
  state._tag === 'Playing'
    ? (state.at?.step ?? state.from)
    : (model.report?.failure?.step ?? model.story.length);

export const beside = (data: Data): Beside => {
  const at = currentStep(data);
  return {
    back: at > 0 ? at - 1 : null,
    next: at + 1 < data.model.story.length ? at + 1 : null,
  };
};

const partMark = (data: Data, index: number): PartMark => {
  if (!isShowingTimeline(data)) return 'None';
  const at = currentStep(data);
  if (index !== at) return index < at ? 'Done' : 'None';
  return isPlaying(data) ? 'Now' : 'Failed';
};

const actsDone = ({ model, state }: Data, count: number): number => {
  if (state._tag !== 'Playing') return model.report?.failure?.act ?? count;
  if (state.at === null || state.at.step === 0) return 0;
  return state.at.act ?? count;
};

const actMark = (mark: PartMark, act: number, done: number): PartMark =>
  mark === 'None' || mark === 'Done'
    ? mark
    : act < done
      ? 'Done'
      : act === done
        ? mark
        : 'None';

export const partRows = (data: Data): ReadonlyArray<PartRow> =>
  storyParts(data).map((part, index) => {
    const mark = partMark(data, index);
    const count = part.do.length;
    const done =
      mark === 'Now' || mark === 'Failed' ? actsDone(data, count) : 0;
    return {
      name: part.name,
      about: partAbout(part),
      mark,
      why:
        mark === 'Failed' ? (data.model.report?.failure?.reason ?? null) : null,
      acts: part.do.map((says, act): ActRow => ({
        says,
        mark: actMark(mark, act, done),
      })),
      share: mark === 'Done' ? 1 : count === 0 ? 0 : done / count,
    };
  });

export const markPlaying = (data: Data) => {
  const at = currentStep(data);
  const total = data.model.story.length;
  const share = partRows(data)[at]?.share ?? 0;
  return {
    _tag: 'Marked',
    mark: { _tag: 'Playing', at, total, done: (at + share) / total },
  } as const;
};

export const flowSaid = (data: Data): string | null => {
  const { report, story } = data.model;
  if (isPlaying(data)) return `${currentStep(data) + 1} of ${story.length}`;
  if (report === null) return null;
  if (!report.ok) return 'Failed';
  const seconds = report.steps.findLast(({ to }) => to !== null)?.to ?? 0;
  return seconds < SHORTEST_SAID
    ? 'Passed'
    : `Passed · ${Math.round(seconds)} s`;
};

const flowMark = (
  { model, state }: Data,
  ids: ReadonlyArray<string>,
): FlowMark => {
  if (state._tag === 'Checking' && ids.includes(state.id)) return 'Checking';
  const known = ids.flatMap((id) => {
    const why = flowWhy(model, id);
    return why === undefined ? [] : [why];
  });
  if (known.some((why) => why !== null)) return 'Failed';
  return known.length > 0 && known.length === ids.length ? 'Passed' : 'None';
};

const flowWhy = (
  { results, notes }: Data['model'],
  id: string,
): string | null | undefined => {
  const here = results[id];
  return here === undefined ? notes.tested[id] : (here.failure?.reason ?? null);
};

const isFolded = ({ model }: Data, id: string) =>
  !(model.folds[id] ?? !id.includes('/'));

const rowFor = (
  data: Data,
  listed: Listed,
  one: Listed['flows'][number],
): FlowRow => {
  const { id, name, depth, kind } = one;
  const isGroup = kind === 'group';
  const ids = Flow.under(listed, id);
  return {
    id,
    name,
    starts: isGroup ? null : flowStarts(listed, one),
    depth,
    isGroup,
    isOpen: !isFolded(data, id),
    count: ids.length,
    mark: flowMark(data, ids),
    why: isGroup ? null : (flowWhy(data.model, id) ?? null),
  };
};

const groupsAbove = (
  { flows }: Pick<Listed, 'flows'>,
  parent: string | null,
): ReadonlyArray<Listed['flows'][number]> => {
  const group = flows.find(({ id }) => id === parent);
  return group === undefined
    ? []
    : [...groupsAbove({ flows }, group.parent), group];
};

export const flowRows = (data: Data): ReadonlyArray<FlowRow> => {
  const listed = listedFlows(data);
  return listed.flows
    .filter(({ parent }) =>
      groupsAbove(listed, parent).every(({ id }) => !isFolded(data, id)),
    )
    .map((one) => rowFor(data, listed, one));
};

export const CHANGED = 'changed';

export const changed = (data: Data): Changed | null => {
  const { notes, seen, folds } = data.model;
  const listed = listedFlows(data);
  const flagged = new Set(notes.flagged?.flows);
  const flows = listed.flows.filter(({ id }) => flagged.has(id));
  if (flows.length === 0) return null;
  const groups = new Map<string, ChangedGroup>();
  for (const one of flows) {
    const id = one.parent ?? '';
    groups.set(id, {
      id,
      name: groupsAbove(listed, one.parent)
        .map(({ name }) => name)
        .join(' › '),
      rows: [
        ...(groups.get(id)?.rows ?? []),
        { ...rowFor(data, listed, one), isSeen: seen.includes(one.id) },
      ],
    });
  }
  return {
    groups: [...groups.values()],
    left: flows.filter(({ id }) => !seen.includes(id)).length,
    isOpen: folds[CHANGED] ?? true,
  };
};

export const runSaid = ({ model, state }: Data): string | null => {
  const results = Object.values(model.results);
  if (state._tag === 'Checking')
    return `${results.length + 1} of ${results.length + 1 + state.next.length}`;
  if (results.length === 0) return null;
  const failed = results.filter(({ ok }) => !ok).length;
  return failed === 0
    ? `${results.length} passed`
    : `${failed} failed, ${results.length - failed} passed`;
};
