import type { Now, Put, Shape } from '../../shared/index.ts';
import { landSnow } from './landing.ts';
import { markPlot } from './plot.ts';
import { growWoods } from './woods.ts';
import { openWorkshop } from './workshop.ts';

export const openClearing = (put: Put, now: Now, shape: Shape) => {
  growWoods(put, now);
  openWorkshop(put, now, shape);
  markPlot(put, now);
  landSnow(put, now);
};
