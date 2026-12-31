import { Flow } from '@kestack/kabuki/fake';
import type { InstanceOf } from '@kestack/kabuki/types';
import type {
  ActRow,
  Beside,
  ChoiceGroup,
  FlowMark,
  FlowRow,
  FlowsShape,
  PartMark,
  PartRow,
} from '../shape.ts';

type Data = Pick<InstanceOf<typeof FlowsShape>, 'model' | 'state' | 'props'>;

type Listed = NonNullable<Data['props']>['listed'];

type Part = Listed['openings'][number] | Listed['steps'][number];

const NONE: Listed = { flows: [], openings: [], steps: [] };

const listedFlows = ({ props }: Data): Listed => props?.listed ?? NONE;

const SHORTEST_SAID = 0.5;

const SEEN_AT_ONCE = 6;

const storyParts = (data: Data): ReadonlyArray<Part> => {
  const { openings, steps } = listedFlows(data);
  return data.model.story.flatMap((id, index) => {
    const from: ReadonlyArray<Part> = index === 0 ? openings : steps;
    return from.find((one) => one.id === id) ?? [];
  });
};

const partAbout = (part: Part) => ('about' in part ? part.about : null);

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
  const known = ids.flatMap((id) => model.results[id] ?? []);
  if (known.some(({ ok }) => !ok)) return 'Failed';
  return known.length > 0 && known.length === ids.length ? 'Passed' : 'None';
};

export const flowRows = (data: Data): ReadonlyArray<FlowRow> => {
  const { flows } = listedFlows(data);
  const isOpen = (id: string) => data.model.folds[id] ?? !id.includes('/');
  const isShown = (parent: string | null): boolean =>
    parent === null ||
    (isOpen(parent) &&
      isShown(flows.find(({ id }) => id === parent)?.parent ?? null));
  return flows
    .filter(({ parent }) => isShown(parent))
    .map(({ id, name, depth, kind }) => {
      const ids = Flow.under({ flows }, id);
      const mark = flowMark(data, ids);
      return {
        id,
        name,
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
