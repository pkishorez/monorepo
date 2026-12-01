import type { InstanceOf } from '@kestack/kabuki/types';
import { keyOf, type TodosShape } from './shape.ts';

type Data = InstanceOf<typeof TodosShape>;

export const droppedKeys = (
  saved: ReadonlyArray<string>,
  live: ReadonlyArray<{ readonly computer: string; readonly name: string }>,
) => {
  const kept = new Set(live.map(keyOf));
  return saved.filter((key) => !kept.has(key));
};

export const screenPropsOf = ({ model, props }: Data) => ({
  instances: model.instances,
  origins: model.origins,
  savedAt: model.savedAt,
  heard: model.heard,
  online: model.online,
  pick: props.pick,
});
