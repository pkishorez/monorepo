import type { Score } from '../film/index.ts';
import { hasHtmlInCanvas, type Need } from '../blocks/index.ts';

const HAS: Readonly<Record<Need, () => boolean>> = {
  'html-in-canvas': hasHtmlInCanvas,
};

export const missingNeeds = ({ needs }: Score): readonly Need[] =>
  needs.filter((need) => !HAS[need]());
