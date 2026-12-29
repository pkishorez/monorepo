import { lightTheme, slab } from '@kestack/film-toolkit';
import tick from '../sounds/land-wood-small.flac?url';
import { block, model, painted, sphere, story } from './kit.ts';

const R = 0.48;
const SIDE = 3.75 - R;
const PULL = 30;
const SLOPE = 0.23;
const DEEP = 1.3;

/** Where each piece hangs, and which way it leans. */
const PIECES = [
  { x: -0.75, y: 11.2, way: 1 },
  { x: 0.75, y: 8.5, way: -1 },
  { x: -0.75, y: 5.8, way: 1 },
  { x: 0.75, y: 3.1, way: -1 },
] as const;
const LONG = 5.7;

/** Rolls down one piece, falls, and lands on the next. */
const roll = () => {
  const step = 1 / 480;
  const [first] = PIECES;
  const top = (i: number, x: number) => {
    const { x: middle, y, way } = PIECES[i]!;
    return (
      y - way * Math.tan(SLOPE) * (x - middle) + (0.17 + R) / Math.cos(SLOPE)
    );
  };
  let [x, vx, vy, on] = [first.x - LONG / 2 + 0.7, 0, 0, 0];
  let y = top(0, x);
  let flying = false;
  const seen: (readonly [number, number])[] = [];
  const lands: number[] = [];
  for (let n = 0; n < 480 * 12; n += 1) {
    seen.push([x, y]);
    if (!flying) {
      const { x: middle, way } = PIECES[on]!;
      vx += way * PULL * (5 / 7) * Math.sin(SLOPE) * Math.cos(SLOPE) * step;
      x += vx * step;
      y = top(on, x);
      if ((x - middle) * way > (LONG / 2) * Math.cos(SLOPE)) {
        flying = true;
        vy = -Math.abs(vx) * Math.tan(SLOPE);
        on += 1;
      }
    } else {
      vy -= PULL * step;
      x += vx * step;
      y += vy * step;
      if (Math.abs(x) > SIDE) {
        x = Math.sign(x) * SIDE;
        vx *= -0.15;
      }
      const floor = on < PIECES.length ? top(on, x) : 0.3 + R;
      if (y <= floor) {
        lands.push(n * step);
        y = floor;
        if (on >= PIECES.length) break;
        flying = false;
        vx *= 0.3;
      }
    }
  }
  seen.push([x, y]);
  const at = (s: number) =>
    seen[Math.min(seen.length - 1, Math.max(0, Math.round(s / step)))]!;
  return { at, lands };
};

export default story(
  'The marble run',
  {
    voice: 'am_michael',
    shot: { y: 6.3, turn: -16, tilt: 7, wide: 10.6 },
    theme: painted(lightTheme, {
      back: '#efe3d2',
      ground: '#e8dac6',
      clay: '#fbf5ea',
      orange: '#e8590c',
    }),
  },
  ({ add, tell, rest, sound }) => {
    add('board', block([8.4, 12.9, 0.4]), [0, 0, -0.95]);
    for (const x of [-3.95, 3.95])
      add(`side ${x}`, block([0.4, 12.9, DEEP + 0.3]), [x, 0, -0.1]);
    add('foot', block([8.4, 0.3, DEEP + 0.5]), [0, 0, 0]);
    const pieces = PIECES.map(({ y, way }, i) =>
      add(
        `piece ${i + 1}`,
        model([LONG, 0.34, DEEP], (shop, group) => {
          const plank = shop.solid(
            slab([LONG, 0.34, DEEP], { corner: 0.16, edge: 0.1 }).translate(
              0,
              -0.17,
              0,
            ),
            { colour: 'clay', rough: 0.6 },
          );
          plank.rotation.z = -way * SLOPE;
          group.add(plank);
          return undefined;
        }),
        [14, y, 9],
      ),
    );
    const marble = add('marble', sphere(R * 2, 'orange'));
    const { at, lands } = roll();
    let go = 99;
    marble.pose((t) => {
      const [x, y] = at(t - go);
      return { x, y: y - R, z: 0 };
    });
    const hang = (i: number, when: number) => {
      const { x, y } = PIECES[i]!;
      pieces[i]!.travelTo([x, y, 0], { at: when, lasts: 1.2, lean: false });
      sound(tick, when + 1, 0.05);
    };
    hang(0, 0);
    tell('Say you are building a marble run.', (on) => hang(1, on('building')));
    tell(
      'A piece here. A piece there.',
      (on) => {
        hang(2, on('here') - 0.3);
        hang(3, on('there') - 0.3);
      },
      0.7,
    );
    tell('Nothing moves yet. It is a plan.', undefined, 0.6);
    tell('That is an Effect.', undefined, 0.5);
    tell(
      'It runs when you let go.',
      (on) => {
        go = on('go') + 0.25;
      },
      0,
    );
    for (const land of lands) sound(tick, go + land, 0.06);
    rest(lands.at(-1)! + 0.2);
    tell('Like that.');
  },
);
