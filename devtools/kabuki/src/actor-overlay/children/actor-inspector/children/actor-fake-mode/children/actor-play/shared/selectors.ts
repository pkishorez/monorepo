import { Path } from '@kestack/kabuki';
import type { InstanceOf } from '@kestack/kabuki/types';
import type { PossibleMove } from '../../../../../../../../server/rpc/session/contract/index.ts';
import { sentenceOf } from '../../../../../shared/index.ts';
import type {
  MoveGroup,
  PlayShape,
  SceneMark,
  SceneRow,
  StepRow,
} from '../shape.ts';

type Data = InstanceOf<typeof PlayShape>;

const capital = (name: string) => name.charAt(0).toUpperCase() + name.slice(1);

const shownMoves = ({ model, state }: Data): ReadonlyArray<PossibleMove> =>
  state._tag === 'Idle' ? model.moves : state.shown;

type Step = PossibleMove['steps'][number];

const lasts = (seconds: number): string =>
  `${seconds < 10 ? Math.round(seconds * 10) / 10 : Math.round(seconds)}s`;

const isFlow = ({ steps }: PossibleMove): boolean =>
  steps.some(({ isGap }) => isGap);

const actsIn = (steps: ReadonlyArray<Step>): number =>
  steps.filter(({ isGap }) => !isGap).length;

const lengthOf = (
  steps: ReadonlyArray<Step>,
  speed: number | undefined,
): string => {
  const count = actsIn(steps);
  const waits = steps.reduce((sum, { seconds = 0 }) => sum + seconds, 0);
  const said = `${count} ${count === 1 ? 'step' : 'steps'}`;
  const time = waits * (speed ?? 1);
  return time === 0 ? said : `${said} · ${lasts(time)}`;
};

const stepRows = (
  steps: ReadonlyArray<Step>,
  speed: number | undefined,
  at: number | null,
): ReadonlyArray<StepRow> => {
  const runs: Array<{ step: Step; from: number; to: number }> = [];
  for (const [index, step] of steps.entries()) {
    const last = runs.at(-1);
    if (last?.step.label === step.label) last.to = index;
    else runs.push({ step, from: index, to: index });
  }
  return runs.map(({ step, from, to }) => {
    const { label, isGap, isOnScreen = false, seconds } = step;
    const count = to - from + 1;
    const mark = at === null || at < from ? 'None' : at > to ? 'Done' : 'Now';
    if (isGap)
      return {
        kind: 'Wait',
        says:
          seconds === undefined
            ? capital(label)
            : `Wait ${lasts(seconds * count * (speed ?? 1))}`,
        times: 1,
        mark,
      };
    return {
      kind: isOnScreen ? 'Screen' : 'Fake',
      says: isOnScreen ? capital(label) : label,
      times: count,
      mark,
    };
  });
};

const playingNow = ({ state }: Data) => {
  if (state._tag !== 'Moving') return null;
  const { move, progress } = state;
  const { at, label } = progress ?? {
    at: 0,
    label: move.steps[0]?.label ?? '',
  };
  const step = Math.max(actsIn(move.steps.slice(0, at + 1)), 1);
  return {
    id: move.id,
    at,
    says: `Step ${step} of ${actsIn(move.steps)}: ${label}`,
  };
};

const groupsWith = (
  data: Data,
  isIn: (move: PossibleMove) => boolean,
): ReadonlyArray<MoveGroup> => {
  const playing = playingNow(data);
  const speed = data.props?.speed;
  const groups = new Map<string, MoveGroup>();
  for (const move of shownMoves(data).filter(isIn)) {
    const id = move.path;
    const key = Path.parse(id as Path).path.at(-1)?.key;
    const { title, moves } = groups.get(id) ?? {
      title:
        key === undefined
          ? sentenceOf(move.actor)
          : `${sentenceOf(move.actor)} ${key}`,
      moves: [],
    };
    const now = playing?.id === move.id ? playing : null;
    const isOpen = now !== null || (data.model.folds[move.id] ?? false);
    groups.set(id, {
      id,
      title,
      moves: [
        ...moves,
        {
          id: move.id,
          name: move.name,
          about: move.about,
          length: lengthOf(move.steps, speed),
          playing: now?.says ?? null,
          steps: isOpen ? stepRows(move.steps, speed, now?.at ?? null) : null,
        },
      ],
    });
  }
  return [...groups.values()];
};

export const flowGroups = (data: Data): ReadonlyArray<MoveGroup> =>
  groupsWith(data, isFlow);

export const eventGroups = (data: Data): ReadonlyArray<MoveGroup> =>
  groupsWith(data, (move) => !isFlow(move));

const markOf = ({ model, state }: Data, id: string): SceneMark => {
  if (state._tag === 'Going' && state.id === id) return 'Going';
  const why = model.results[id];
  return why === undefined ? 'None' : why === null ? 'Passed' : 'Failed';
};

export const sceneRows = (data: Data): ReadonlyArray<SceneRow> => {
  const { model } = data;
  const byId = new Map(model.scenes.map((scene) => [scene.id, scene]));
  const parents = new Set(model.scenes.map(({ parent }) => parent));
  const above = (id: string): ReadonlyArray<string> => {
    const parent = byId.get(id)?.parent ?? null;
    return parent === null ? [] : [parent, ...above(parent)];
  };
  const toFailures = new Set(
    model.scenes
      .filter(({ id }) => markOf(data, id) === 'Failed')
      .flatMap(({ id }) => above(id)),
  );
  const isOpen = (id: string) =>
    model.folds[id] ?? (byId.get(id)?.parent === null || toFailures.has(id));
  return model.scenes
    .filter(({ id }) => above(id).every(isOpen))
    .map(({ id, name, parent, actor }) => ({
      id,
      name: capital(name),
      actor:
        parent === null || byId.get(parent)?.actor !== actor
          ? sentenceOf(actor)
          : null,
      depth: above(id).length,
      isOpen: parents.has(id) ? isOpen(id) : null,
      isLast: model.last === id,
      mark: markOf(data, id),
      why: model.results[id] ?? null,
    }));
};

export const places = ({
  model,
}: Data): ReadonlyArray<{
  readonly id: string;
  readonly name: string;
  readonly depth: number;
  readonly isLast: boolean;
}> =>
  model.scenes.map(({ id, name, depth }) => ({
    id,
    name: capital(name),
    depth,
    isLast: model.last === id,
  }));

export const hasAny = ({ model }: Pick<Data, 'model'>): boolean =>
  model.scenes.length > 0 || model.moves.length > 0;

export const isBusy = ({ state }: Data): boolean => state._tag !== 'Idle';

export const isGoing = ({ state }: Data): boolean => state._tag === 'Going';

export const scenesSaid = ({ model, state }: Data): string | null => {
  const results = Object.values(model.results);
  if (state._tag === 'Going' && state.isAll)
    return `${results.length} of ${model.scenes.length} played`;
  if (results.length === 0) return null;
  const failed = results.filter((why) => why !== null).length;
  const passed = results.length - failed;
  return failed === 0
    ? `${passed} passed`
    : passed === 0
      ? `${failed} failed`
      : `${failed} failed, ${passed} passed`;
};

export const canStopScenes = ({ state }: Data): boolean =>
  state._tag === 'Going' && state.next.length > 0;

export const cardProblem = ({ model }: Data): string | null =>
  model.refused ??
  (model.last === null ? null : (model.results[model.last] ?? null));
