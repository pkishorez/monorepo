import { lightTheme, slab } from '@kestack/film-toolkit';
import * as THREE from 'three';
import { words } from '../things/stage.ts';
import { model, painted, story } from './kit.ts';

const SIDE = 10;
const GAP = 1.08;
const ODD = { row: 6, column: 5 };
const spot = (i: number) => (i - (SIDE - 1) / 2) * GAP;

const ease = (u: number) => {
  const x = Math.min(1, Math.max(0, u));
  return x * x * (3 - 2 * x);
};

export default story(
  'One in a hundred',
  {
    voice: 'am_puck',
    shot: { y: 0, z: 0, tilt: 48, turn: -24, wide: 15.6 },
    theme: painted(lightTheme, {
      back: '#e6e9e4',
      ground: '#dfe3dc',
      clay: '#fbfbf8',
      red: '#d9342b',
      ink: '#20231f',
    }),
  },
  ({ add, camera, tell, rest }) => {
    let [come, turns, leave] = [0.3, 99, 99];
    add(
      'people',
      model([11, 0.9, 11], (shop, group) => {
        const cube = slab([0.82, 0.82, 0.82], { corner: 0.16, edge: 0.1 });
        const all = Array.from({ length: SIDE * SIDE }, (_, i) => {
          const [row, column] = [Math.floor(i / SIDE), i % SIDE];
          const odd = row === ODD.row && column === ODD.column;
          const one = new THREE.Group();
          one.position.set(spot(column), 0, spot(row));
          const white = shop.solid(cube, { colour: 'clay', rough: 0.6 });
          one.add(white);
          const red = odd && shop.solid(cube, { colour: 'red', rough: 0.5 });
          if (red) one.add(red);
          group.add(one);
          const far = Math.hypot(row - ODD.row, column - ODD.column);
          return { one, white, red, odd, far, late: (row + column) * 0.045 };
        });
        return (t) => {
          for (const { one, white, red, odd, far, late } of all) {
            const here = ease((t - come - late) / 0.7);
            const gone = odd ? 0 : ease((t - leave - far * 0.09) / 0.8);
            one.position.y = -1.05 * (1 - here) - 1.05 * gone;
            one.visible = here > 0 && gone < 1;
            if (red) {
              white.position.y = -1.05 * ease((t - turns) / 0.4);
              red.position.y = -1.05 * (1 - ease((t - turns - 0.4) / 0.7));
            }
          }
        };
      }),
    );
    tell(
      'A hundred people open your app.',
      (on) => {
        come = on('a') - 0.6;
      },
      0.5,
    );
    tell('Ninety-nine of them get their page.', undefined, 0.4);
    tell(
      'One does not.',
      (on) => {
        turns = on('does');
      },
      0.7,
    );
    const [x, z] = [spot(ODD.column), spot(ODD.row)];
    tell(
      'And your code never told you about that one.',
      (on) => {
        leave = on('never');
        const start = on('and');
        const lasts = 3.2;
        camera.pose((t) => {
          const u = ease((t - start) / lasts);
          return {
            x: x * u,
            y: 1.3 * u,
            z: z * u,
            tilt: 48 - 34 * u,
            turn: -24 + 12 * u,
            wide: 15.6 * (5.6 / 15.6) ** u,
          };
        });
      },
      0.6,
    );
    tell('An Effect does. It has a name for it.', (on) =>
      add('name', words('NotFound', { tall: 0.95, strong: true }), [
        x,
        1.75,
        z,
      ]).appear({ at: on('name'), lasts: 0.5 }),
    );
    rest(1.2);
  },
);
