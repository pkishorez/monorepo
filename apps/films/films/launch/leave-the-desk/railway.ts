import * as THREE from 'three';
import { heap, model, type Shop } from '../kit.ts';
import { type Heap, land, RAILS, shore, TUNNEL } from './land.ts';
import { band, bend, brick, cut, post, rect, roof } from './shapes.ts';

const STONE = '#cdbb9d';
const between = (from: number, to: number) =>
  RAILS.points.filter((_, i) => {
    const s = (i / (RAILS.points.length - 1)) * RAILS.long;
    return s >= from && s <= to;
  });

/** The mouth of a tunnel: a wall of stone with an arch, and its wings. */
const mouth = ({ put }: Heap, s: number, facing: 1 | -1) => {
  const { x, y, z, turn } = RAILS.at(s);
  const wall = new THREE.Shape();
  wall.moveTo(-2.3, -0.5);
  wall.lineTo(-2.3, 1.15);
  wall.lineTo(-1.25, 2.05);
  wall.lineTo(1.25, 2.05);
  wall.lineTo(2.3, 1.15);
  wall.lineTo(2.3, -0.5);
  wall.closePath();
  const hole = new THREE.Path();
  hole.moveTo(-0.68, -0.4);
  hole.lineTo(-0.68, 0.8);
  hole.absarc(0, 0.8, 0.68, Math.PI, 0, true);
  hole.lineTo(0.68, -0.4);
  hole.closePath();
  wall.holes.push(hole);
  const spin = turn + (facing * Math.PI) / 2;
  const place = [x, y, z] as const;
  put(cut(wall, 0.5, 0.04).translate(0, 0, -0.3), STONE, place, spin);
  // The stones around the arch stand out a little.
  for (let i = 0; i <= 10; i += 1) {
    const a = (i / 10) * Math.PI;
    put(
      brick([0.21, 0.2, 0.16], [0, -0.1, 0], 0.02)
        .rotateZ(a - Math.PI / 2)
        .translate(Math.cos(a) * 0.79, 0.8 + Math.sin(a) * 0.79, 0.22),
      i === 5 ? '#c07a55' : '#e2d3b8',
      place,
      spin,
    );
  }
  put(brick([2.7, 0.14, 0.62], [0, 2.02, -0.05], 0.04), '#e2d3b8', place, spin);
  // Inside it is dark.
  const dark = rect(new THREE.Shape(), [-0.72, -0.2, 0.72, 1.52]);
  put(
    new THREE.ShapeGeometry(dark).translate(0, 0, -0.12),
    '#2a2320',
    place,
    spin,
  );
};

/** A bridge of arches under the rails, from one bank to the other. */
const arches = ({ put }: Heap, from: number, to: number, high: number) => {
  const long = to - from;
  const count = Math.max(2, Math.round(long / 1.9));
  const each = long / count;
  const wall = rect(new THREE.Shape(), [0, -high, long, -0.12]);
  for (let i = 0; i < count; i += 1) {
    const [mid, r] = [(i + 0.5) * each, each * 0.38];
    const spring = Math.max(-high + 0.02, -0.38 - r);
    const hole = new THREE.Path();
    hole.moveTo(mid - r, -high + 0.01);
    hole.lineTo(mid - r, spring);
    hole.absarc(mid, spring, r, Math.PI, 0, true);
    hole.lineTo(mid + r, -high + 0.01);
    hole.closePath();
    wall.holes.push(hole);
  }
  const body = new THREE.ExtrudeGeometry(wall, {
    depth: 0.96,
    bevelEnabled: false,
    curveSegments: 14,
  }).translate(0, 0, -0.48);
  put(bend(body, RAILS, from), '#c98a68');
  const deck = between(from - 0.3, to + 0.3);
  for (const side of [-1, 1]) {
    put(
      band(deck, 0.07, { thick: 0.3, aside: side * 0.55, lift: 0.14 }),
      '#e2d3b8',
    );
  }
  put(band(deck, 0.56, { thick: 0.16, lift: -0.02 }), '#d8cbb4');
};

const station = ({ put }: Heap, s: number) => {
  const { x, y, z, turn } = RAILS.at(s);
  const at = [x, y, z] as const;
  const add = (shape: THREE.BufferGeometry, colour: `#${string}`) =>
    put(shape, colour, at, turn);
  // All of it as large as in life: the platform is 34 metres long.
  // Behind the rails, so the train stands in front of it.
  add(brick([8.4, 0.38, 1.5], [0, -0.16, -1.35], 0.05), '#d8cbb4');
  add(brick([8.4, 0.05, 0.12], [0, 0.21, -0.68], 0.02), '#f0e4cc');
  add(brick([2.5, 1.05, 0.9], [-1.7, 0.16, -1.6], 0.04), '#e6cfa6');
  for (const slope of roof([2.9, 0.62, 1.4], 0.1, 1.2))
    add(slope.translate(-1.7, 0, -1.6), '#b0593c');
  add(brick([0.42, 0.74, 0.06], [-1.7, 0.17, -1.13], 0.02), '#2f5d5c');
  for (const wx of [-2.45, -0.95]) {
    add(brick([0.5, 0.5, 0.06], [wx, 0.42, -1.14], 0.02), '#f3e8d3');
    add(brick([0.38, 0.38, 0.06], [wx, 0.48, -1.12], 0.01), '#4a4640');
  }
  // The roof over the platform.
  for (const px of [0.4, 1.9, 3.4])
    add(post(0.045, 0.04, 0.8, [px, 0.2, -1.35], 10), '#2f5d5c');
  add(brick([3.6, 0.09, 1.25], [1.9, 1, -1.35], 0.04), '#2f5d5c');
  for (const bx of [1.1, 2.7])
    add(brick([0.7, 0.12, 0.22], [bx, 0.22, -1.6], 0.03), '#a8693f');
};

/** Where the middle of the train stands when it waits. */
export const STATION = RAILS.near(-8, 10.9).s;

/** Rails, sleepers, bridges, both ends of the tunnel, and the station. */
export const buildRailway = (pile: Heap) => {
  const { put } = pile;
  for (const [from, to] of [
    [0, TUNNEL.goesIn + 0.8],
    [TUNNEL.comesOut - 0.8, RAILS.long],
  ] as const) {
    const part = between(from, to);
    put(band(part, 0.52, { thick: 0.3, lift: -0.06, edge: 0.08 }), '#b5a68e');
    for (const side of [-0.18, 0.18])
      put(
        band(part, 0.025, { thick: 0.07, lift: 0.05, aside: side, edge: 0.01 }),
        '#6d6257',
      );
    for (let s = from + 0.2; s < to; s += 0.3) {
      const { x, y, z, turn } = RAILS.at(s);
      put(
        new THREE.BoxGeometry(0.09, 0.06, 0.62),
        '#7a5a44',
        [x, y - 0.05, z],
        turn,
      );
    }
  }
  // A bridge wherever the land falls away under the rails.
  let since: number | undefined;
  for (let s = 0; s < RAILS.long; s += 0.3) {
    const { x, y, z } = RAILS.at(s);
    const open = y - land(x, z) > 0.3 && shore(x, z) < 1.4;
    if (open) since ??= s;
    else if (since !== undefined) {
      arches(pile, since - 0.5, s + 0.5, y + 0.1);
      since = undefined;
    }
  }
  mouth(pile, TUNNEL.goesIn, -1);
  mouth(pile, TUNNEL.comesOut, 1);
  station(pile, STATION);
};

/** A coach is 14 metres long, 2.9 wide and 3.7 high. The train has two. */
const CAR = 3.5;
const WIDE = 0.72;
const GAP = 0.14;
const CARS = 2;
/** How far from its middle a coach stands on its wheels. */
const WHEELS = 1.15;

const coach = (shop: Shop, front: 1 | -1) => {
  const group = new THREE.Group();
  const { box, put, done } = heap(shop, group, 0.45);
  put(brick([CAR, 0.26, WIDE], [0, 0.2, 0], 0.06), '#c4563b');
  box([CAR, 0.45, WIDE], [0, 0.42, 0], '#f1e2c4', { corner: 0.09, edge: 0.07 });
  box([CAR - 0.12, 0.09, WIDE - 0.08], [0, 0.84, 0], '#7c6f63', {
    corner: 0.12,
    edge: 0.04,
  });
  put(brick([CAR - 0.2, 0.12, 0.5], [0, 0.11, 0], 0.03), '#4a413a');
  for (const x of [
    -WHEELS - 0.24,
    -WHEELS + 0.24,
    WHEELS - 0.24,
    WHEELS + 0.24,
  ])
    for (const z of [-0.2, 0.2])
      put(
        new THREE.CylinderGeometry(0.105, 0.105, 0.05, 16)
          .rotateX(Math.PI / 2)
          .translate(x, 0.1, z),
        '#3a332e',
      );
  const panes: THREE.BufferGeometry[] = [];
  const side = WIDE / 2;
  for (const z of [-1, 1]) {
    // Two doors, and windows before, between and behind them.
    for (const x of [-0.72, 0.72]) {
      put(brick([0.34, 0.54, 0.02], [x, 0.26, z * side], 0.008), '#b24a34');
      put(
        brick([0.2, 0.2, 0.02], [x, 0.54, z * (side + 0.006)], 0.008),
        '#4d5a58',
      );
    }
    for (const x of [-1.42, -1.1, -0.34, 0, 0.34, 1.1, 1.42]) {
      put(brick([0.26, 0.22, 0.02], [x, 0.53, z * side], 0.008), '#4d5a58');
      panes.push(
        new THREE.PlaneGeometry(0.24, 0.2)
          .rotateY(z > 0 ? 0 : Math.PI)
          .translate(x, 0.64, z * (side + 0.013)),
      );
    }
  }
  // The window of the driver, and two lights.
  const nose = (front * CAR) / 2;
  put(brick([0.03, 0.24, 0.5], [nose, 0.53, 0], 0.01), '#4d5a58');
  for (const z of [-0.22, 0.22])
    put(
      new THREE.SphereGeometry(0.04, 12, 8).translate(nose, 0.34, z),
      '#fff0cf',
    );
  done();
  return { group, panes };
};

const white = () => {
  const map = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  map.needsUpdate = true;
  return map;
};

/** A pane that shines as warm as `on` says, from 0 to 1. */
export const lightPane = (
  shop: Shop,
  shape: THREE.BufferGeometry,
  colour: `#${string}`,
  on: (t: number) => number,
) => {
  const pane = shop.print(shape, { as: 'ink', map: white() }, colour);
  return {
    pane,
    show: (t: number) => {
      const seen = on(t);
      pane.visible = seen > 0.01;
      shop.fade(pane, seen);
    },
  };
};

/** The little train. `gone` says how far its middle has come. */
export const train = (
  gone: (t: number) => number,
  lights: (t: number) => number,
) =>
  model([1, 1, 1], (shop, group) => {
    const coaches = Array.from({ length: CARS }, (_, i) => {
      const { group: one, panes } = coach(shop, i ? -1 : 1);
      const shows = panes.map((shape) => {
        const { pane, show } = lightPane(shop, shape, '#ffd694', lights);
        one.add(pane);
        return show;
      });
      group.add(one);
      return { one, shows };
    });
    return (t) =>
      coaches.forEach(({ one, shows }, i) => {
        const s = gone(t) + ((CARS - 1) / 2 - i) * (CAR + GAP);
        const [front, back] = [RAILS.at(s + WHEELS), RAILS.at(s - WHEELS)];
        one.position.set(
          (front.x + back.x) / 2,
          (front.y + back.y) / 2 + 0.03,
          (front.z + back.z) / 2,
        );
        one.rotation.set(
          0,
          Math.atan2(back.z - front.z, front.x - back.x),
          Math.atan2(front.y - back.y, WHEELS * 2),
        );
        // Under the hill nothing of it can show.
        one.visible = s < TUNNEL.goesIn + 3 || s > TUNNEL.comesOut - 3;
        for (const show of shows) show(t);
      });
  });
