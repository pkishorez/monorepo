import type { SlideMeta } from '../../../../services/show-link/contract/index.ts';
import type { InstanceOf } from '@kestack/kabuki/types';
import { inPoints, placed } from '../../../../logic/shared/index.ts';
import type { Placed } from '../../../../logic/shared/index.ts';
import type { Measured, State, StageShape } from './shape.ts';

export interface Place {
  readonly slide: number;
  readonly step: number;
}

const stepsAt = (slides: ReadonlyArray<SlideMeta>, slide: number) =>
  slides[slide]?.steps ?? 0;

export const clamp = (
  slides: ReadonlyArray<SlideMeta>,
  place: Place,
): Place => {
  if (slides.length === 0)
    return { slide: Math.max(0, place.slide), step: Math.max(0, place.step) };
  const slide = Math.min(Math.max(0, place.slide), slides.length - 1);
  return {
    slide,
    step: Math.min(Math.max(0, place.step), stepsAt(slides, slide)),
  };
};

export const idleState = (deck: string | null): State =>
  deck === null ? { _tag: 'Waiting' } : { _tag: 'Slides' };

export const liveId = (state: State) =>
  state._tag === 'Live' ? state.id : null;

export const sizeOf = (sizes: ReadonlyArray<Measured>, id: string) =>
  sizes.find((each) => each.id === id);

export const placedOf = (
  model: InstanceOf<typeof StageShape>['model'],
  id: string,
): Placed | null => {
  const size = sizeOf(model.sizes, id);
  if (size === undefined) return null;
  const frame = model.watched.find((each) => each.id === id)?.frame;
  return placed(inPoints(size, model.ratio), frame);
};
