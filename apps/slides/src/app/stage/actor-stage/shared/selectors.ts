import type { InstanceOf } from '@kestack/kabuki/types';
import { inPoints, placed } from '../../../shared/index.ts';
import type { Placed } from '../../../shared/index.ts';
import type { State, StageShape } from '../shape.ts';

export const liveId = (state: State) =>
  state._tag === 'Live' ? state.id : null;

export const placedOf = (
  model: InstanceOf<typeof StageShape>['model'],
  id: string,
): Placed | null => {
  const size = model.sizes.find((each) => each.id === id);
  if (size === undefined) return null;
  const frame = model.watched.find((each) => each.id === id)?.frame;
  return placed(inPoints(size, model.ratio), frame);
};
