import { Path } from '@kestack/kabuki';
import type { InstanceOf } from '@kestack/kabuki/types';
import type { PossibleMove } from '../../../../../../../../server/rpc/session/contract/index.ts';
import { sentenceOf } from '../../../../../shared/index.ts';
import type { MoveGroup, PlayShape, SceneMark, SceneRow } from '../shape.ts';

type Data = InstanceOf<typeof PlayShape>;

const capital = (name: string) => name.charAt(0).toUpperCase() + name.slice(1);

const shownMoves = ({ model, state }: Data): ReadonlyArray<PossibleMove> =>
  state._tag === 'Idle' ? model.moves : state.shown;

export const moveGroups = (data: Data): ReadonlyArray<MoveGroup> => {
  const groups = new Map<string, MoveGroup>();
  for (const move of shownMoves(data)) {
    const id = move.path;
    const key = Path.parse(id as Path).path.at(-1)?.key;
    const { title, moves } = groups.get(id) ?? {
      title:
        key === undefined
          ? sentenceOf(move.actor)
          : `${sentenceOf(move.actor)} ${key}`,
      moves: [],
    };
    groups.set(id, { id, title, moves: [...moves, move] });
  }
  return [...groups.values()];
};

export const playingMove = ({
  state,
}: Data): { readonly id: string; readonly says: string } | null => {
  if (state._tag !== 'Moving') return null;
  const { move, progress } = state;
  const { at, total, label } = progress ?? {
    at: 0,
    total: move.steps.length,
    label: move.steps[0]?.label ?? '',
  };
  return { id: move.id, says: `Step ${at + 1} of ${total}: ${label}` };
};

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
