import type { Now, Put, Shape } from '../../shared/index.ts';
import { flyBalloons } from './balloons.ts';
import { raiseBuildings } from './buildings.ts';
import { plantGreens } from './greens.ts';
import { planCity } from './plan.ts';
import { openStreets } from './streets.ts';

export const growCity = (put: Put, now: Now, shape: Shape) => {
  const city = planCity();
  raiseBuildings(put, city, now);
  plantGreens(put, city, now);
  openStreets(put, now);
  flyBalloons(put, now, shape);
};
