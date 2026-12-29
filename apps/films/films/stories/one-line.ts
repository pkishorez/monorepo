import { lightTheme } from '@kestack/film-toolkit';
import * as THREE from 'three';
import { words } from '../things/stage.ts';
import { model, painted, sphere, story } from './kit.ts';

/** The whole story is the shape of this line. */
const way = (() => {
  const points: THREE.Vector3[] = [];
  const to = (x: number, y: number, z = 0.55) =>
    points.push(new THREE.Vector3(x, y, z));
  for (let x = -7; x <= 5; x += 0.6) to(x, 0);
  // It falls,
  for (const [x, y] of [
    [5.8, -0.25],
    [6.4, -1.1],
    [6.8, -2.3],
    [7.3, -3.2],
    [8.2, -3.5],
  ] as const)
    to(x, y);
  // goes round three times, a little higher each time,
  for (let turn = 0; turn < 3; turn += 1)
    for (let i = 1; i <= 16; i += 1) {
      const a = (i / 16) * Math.PI * 2;
      const share = turn + i / 16;
      const r = 1.25;
      to(
        8.2 + share * 1.9 + Math.sin(a) * r,
        -3.5 + r - Math.cos(a) * r + share * 0.55,
        0.55 + share * 0.24,
      );
    }
  // and gets there.
  for (const [x, y] of [
    [14.9, -1.7],
    [15.8, -1],
    [16.7, -0.3],
    [17.8, 0],
  ] as const)
    to(x, y, 1.2);
  for (let x = 18.6; x <= 21; x += 0.6) to(x, 0, 1.2);
  return new THREE.CatmullRomCurve3(points, false, 'centripetal');
})();
const PARTS = 1400;
const LONG = way.getLength();
/** How far along the line a place is, from 0 to 1. */
const shareAt = (x: number, after = 0) => {
  for (let i = Math.round(after * PARTS); i <= PARTS; i += 1)
    if (way.getPointAt(i / PARTS).x >= x) return i / PARTS;
  return 1;
};
const FALLS = shareAt(5);
const DOWN = shareAt(8.2, FALLS);
const ROUND = (2 * Math.PI * 1.25 + 0.9) / LONG;
const ends = (n: number) => DOWN + n * ROUND;

export default story(
  'One line',
  {
    voice: 'am_fenrir',
    shot: { y: -1.2, tilt: 0, wide: 9, x: -5.5 },
    onWall: true,
    theme: painted(lightTheme, {
      back: '#f3f1ee',
      ground: '#efedea',
      red: '#e5342b',
      ink: '#1c1b1a',
    }),
  },
  ({ add, camera, tell, rest }) => {
    /** When the pen is where. */
    const keys: (readonly [number, number])[] = [[0, 0.02]];
    const smooth = (u: number) => u * u * (3 - 2 * u);
    const shareNow = (t: number) => {
      const next = keys.findIndex(([when]) => when > t);
      if (next < 0) return keys.at(-1)![1];
      const [[a, from], [b, till]] = [keys[next - 1]!, keys[next]!];
      return from + (till - from) * smooth((t - a) / (b - a));
    };
    /** When we step back, to see all of it. */
    let whole = 99;
    const draw = (from: number, until: number, share: number) => {
      keys.push([from, keys.at(-1)![1]], [until, share]);
    };
    add(
      'line',
      model(
        [30, 6, 1],
        (shop, group) => {
          const tube = new THREE.TubeGeometry(way, PARTS, 0.115, 20);
          group.add(shop.solid(tube, { colour: 'red', rough: 0.45 }));
          return (t) =>
            tube.setDrawRange(0, Math.floor(shareNow(t) * PARTS) * 20 * 6);
        },
        'red',
      ),
    );
    add('pen', sphere(0.5, 'red')).pose((t) => {
      const { x, y, z } = way.getPointAt(shareNow(t));
      return { x, y: y - 0.25, z };
    });
    // The camera walks beside the pen, and is never in a hurry.
    camera.pose((t) => {
      let sum = 0;
      for (let i = 0; i < 24; i += 1)
        sum += way.getPointAt(shareNow(Math.max(0, t - 0.5 + i / 24))).x;
      const x = sum / 24 + 0.6;
      const u = smooth(Math.min(1, Math.max(0, (t - whole) / 2.4)));
      return {
        x: x + (12.2 - x) * u,
        y: -1.2 - 1.9 * u,
        wide: 9 * (20.5 / 9) ** u,
      };
    });
    tell('You ask a question. And you expect an answer.', (on) =>
      draw(on('you'), on('answer') + 0.4, FALLS - 0.03),
    );
    tell(
      'But sometimes, it falls.',
      (on) => draw(on('sometimes'), on('falls') + 0.8, DOWN),
      0.6,
    );
    tell(
      'So you try again.',
      (on) => draw(on('try'), on('again') + 0.7, ends(1)),
      0.5,
    );
    tell(
      'And again.',
      (on) => draw(on('and'), on('again') + 0.6, ends(2)),
      0.4,
    );
    tell(
      'And again.\u200a',
      (on) => draw(on('and'), on('again') + 0.6, ends(3)),
      0.5,
    );
    tell(
      'Until it gets there.',
      (on) => draw(on('until'), on('there') + 0.9, 1),
      0.7,
    );
    tell('In Effect, all of this is one word. Retry.', (on) => {
      whole = on('in') - 0.2;
      add(
        'retry',
        words('retry', { tall: 3.4, strong: true }),
        [12.2, -10.4, 0.4],
      ).appear({ at: on('retry'), lasts: 0.5 });
    });
    rest(0.8);
  },
);
