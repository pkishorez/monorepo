import type { Now, Put } from '../../shared/index.ts';
import { raiseBuildings } from './buildings.ts';
import { plantGreens } from './greens.ts';
import { planCity } from './plan.ts';
import { openStreets } from './streets.ts';

export const growCity = (put: Put, now: Now) => {
  const city = planCity();
  raiseBuildings(put, city, now);
  plantGreens(put, city, now);
  openStreets(put, now);
};
