import type { Shot } from '@kestack/film-toolkit';
import { LAST, STARTS } from '../scenes.ts';
import { ease, mix } from '../shared/index.ts';

const ROUND = 64;

export const makeTour = () => {
  let way = 0;
  return (shot: Shot, t: number, seconds: number): Shot => {
    const u = ease(t, STARTS, LAST);
    if (u === 0) {
      way = 0;
      return shot;
    }
    way += ((Math.PI * 2) / ROUND) * seconds * u;
    if (u === 1 && way > Math.PI) way -= Math.PI * 2;
    const round = way * u;
    const near = Math.sin(round) ** 2;
    const behind = (1 - Math.cos(round)) / 2;
    const turn = shot.turn + (round * 180) / Math.PI;
    const side = (turn * Math.PI) / 180;
    return {
      ...shot,
      turn,
      tilt: shot.tilt + 8 * behind + 3 * near,
      wide: shot.wide * (1 - 0.42 * near),
      lens: mix(shot.lens, 34, u),
      x: shot.x + Math.sin(side) * 5 * near,
      z: shot.z + Math.cos(side) * 5 * near,
    };
  };
};
