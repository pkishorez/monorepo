import { custom } from '@kestack/film-toolkit';
import * as THREE from 'three';
import { laptop, phone, words } from '../heaven.ts';
import { launch, settling, smooth } from '../kit.ts';
import music from '../../sounds/make-it-yours-score.m4a?url';
import { feed } from './feed.ts';
import { type Day, lightAt, START } from './light.ts';
import { panes } from './panes.ts';
import { DESK, LAMP, LAPTOP, PHONE, room, SMALL, TABLE, UP } from './room.ts';
import { spill } from './spill.ts';
import { town } from './town.ts';

const files = import.meta.glob<string>('../screens/*', {
  query: '?url',
  import: 'default',
  eager: true,
});
const real = (name: string) => files[`../screens/${name}`]!;

let day: Day = [];

/** Light from a place, such as a lamp. What gives it is hidden deep in the ground. */
const lightFrom = (colour: `#${string}`) =>
  custom({
    size: [1, 1, 1],
    colour,
    build: (shop) => ({
      object: shop.solid(
        new THREE.SphereGeometry(0.02, 8, 6).translate(0, -9, 0),
        { colour },
      ),
    }),
  });

interface Look {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly turn: number;
  readonly tilt: number;
  readonly wide: number;
  readonly lens: number;
  readonly blur: number;
  /** How many units nearer than the thing it is sharp. */
  readonly focus?: number;
}

/** Places in the room, in the set. */
const inRoom = <
  Place extends { x: number; y: number; z: number; scale: number },
>(
  place: Place,
) => ({
  ...place,
  x: place.x * SMALL,
  y: UP + place.y * SMALL,
  z: place.z * SMALL,
  scale: place.scale * SMALL,
});

/** The camera close to one thing in the room. It aims far behind it, so that the light reaches the whole room. */
const look = ({ x, y, z, turn, tilt, wide, lens, blur, focus = 0 }: Look) => {
  const [a, b] = [turn, tilt].map((one) => (one * Math.PI) / 180) as [
    number,
    number,
  ];
  const away = wide / (16 / 9) / 2 / Math.tan((lens * Math.PI) / 360);
  const behind = 9;
  return {
    x: (x - behind * Math.cos(b) * Math.sin(a)) * SMALL,
    y: UP + (y - behind * Math.sin(b)) * SMALL,
    z: (z - behind * Math.cos(b) * Math.cos(a)) * SMALL,
    turn, tilt, lens,
    wide: ((wide * (away + behind)) / away) * SMALL,
    focus: (behind + focus) * SMALL,
    blur: blur * SMALL,
  }; // prettier-ignore
};

export default launch(
  'Make it yours',
  ({ add, camera, chapter, rest, sound, tell }) => {
    sound(music, 0, 0.42);
    chapter('Not yours');
    rest(1);
    let types = 0;
    tell('You wanted to learn one thing tonight.', (on) => {
      types = on('learn');
    });
    rest(1);
    const made = tell(
      "But this app wasn't made for that. It was made to keep you here.",
    );
    rest(1);
    const later = tell("An hour later, you're still scrolling.");
    rest(4.4);
    let change = 0;
    tell("And you can't change it, because it isn't yours.", (on) => {
      change = on('change');
    });
    rest(1.5);

    chapter('Yours');
    const make = tell('So make one that is.');
    rest(4.6);
    const ask = tell('Tell your AI what you need, in your own words.');
    rest(2.2);
    const write = tell('It writes the app, in a folder on your own computer.');
    rest(1.3);
    const build = tell('Connect builds it, and runs it.');
    rest(2.4);
    const three = tell('One topic. Three videos. No feed.');
    rest(1);
    let one = 0;
    tell('Still too much? Make it one a day.', (on) => {
      one = on('one');
    });
    rest(1.6);
    let asks = 0;
    tell('Want to take notes? Just ask.', (on) => {
      asks = on('ask');
    });
    rest(2.2);

    chapter('Everywhere');
    let rises = 0;
    const both = tell(
      "It's on your phone, too. The same app, the same notes.",
      (on) => {
        rises = on('phone') - 0.6;
      },
    );
    rest(2.4);
    const when = { screen: 0, server: 0, data: 0 };
    const parts = tell(
      'The screen, the server, the data: all of it is yours to change.',
      (on) => {
        when.screen = on('screen');
        when.server = on('server');
        when.data = on('data');
      },
    );
    rest(2.9);
    const last = tell('Connect. Software that fits you.');
    rest(3.2);
    add('end', words('.', 0.1), [0, -9]).rise({ lasts: 0.3 });

    const back = make.start - 0.9;
    const flies = make.start + 0.1;
    const lands = ask.start + 0.2;
    const closes = parts.end + 0.7;
    day = [
      { at: 0, look: 'dusk' },
      { at: later.start - 0.6, look: 'dusk' },
      { at: later.end + 3, look: 'night' },
      { at: flies + 1.4, look: 'night' },
      { at: flies + 3.7, look: 'dawn' },
      { at: lands + 0.6, look: 'morning' },
    ];
    const evening = (t: number) =>
      (0.35 + 0.65 * smooth((t - later.start) / 3)) *
      (1 - smooth((t - flies - 1.6) / 2));

    add('town', town(evening)).pose(() => ({ scale: 0.4 }));
    add(
      'room',
      room((t) => 0.9 * (1 - smooth((t - flies - 1.8) / 2.2))),
    ).pose(() => inRoom({ x: 0, y: 0, z: 0, scale: 1 }));
    const glows = (x: number, y: number, z: number, glow: number) => ({
      ...inRoom({ x, y, z, scale: 1 }), y: UP + y * SMALL - 0.5, scale: 1, glow,
    }); // prettier-ignore
    add('lamp light', lightFrom('#ffcb8e')).pose((t) =>
      glows(
        LAMP.x + 1,
        LAMP.y - 0.5,
        LAMP.z + 2.5,
        0.8 * (1 - smooth((t - flies - 1.8) / 2.2)),
      ),
    );
    add('screen light', lightFrom('#ff9a5c')).pose((t) =>
      glows(TABLE.x, TABLE.y + 0.8, TABLE.z + 2,
        0.35 * smooth((t - made.start) / 1.5) * (1 - smooth((t - back - 1) / 0.6)))); // prettier-ignore

    // The phone on the low table, with an app that is not yours.
    const stand = inRoom({
      x: TABLE.x,
      y: TABLE.y + 0.1,
      z: TABLE.z + 0.02,
      scale: PHONE,
    });
    add('old app', feed({
      types, comes: made.start + 0.1, races: later.start - 0.2, stops: later.end + 3.4,
      taps: [change, change + 1.1], off: back + 0.9,
    })).pose(() => stand); // prettier-ignore
    add('cards', spill(later.start + 0.5, 4.2, back)).pose(() =>
      inRoom({ x: 0, y: 0, z: 0, scale: 1 }),
    );
    add(
      'phone on the table',
      phone({ takes: [{ url: real('p-idea-one.png'), at: 0 }], lit: () => 0 }),
    ).pose(() => stand);

    const leaves = parts.start - 0.8;
    // The laptop on the desk, where the app is made.
    const builds = build.start - 0.3;
    const work = { x: DESK.x - 0.35, y: DESK.y, z: DESK.z + 0.5 };
    add('laptop', laptop({
      takes: [
        { url: real('d-ask.mp4'), at: 0, plays: ask.start + 0.3 },
        { url: real('d-write.mp4'), at: write.start, plays: write.start + 0.1 },
        { url: real('d-build.mp4'), at: builds, plays: builds, speed: 1.1 },
        { url: real('d-idea-three.png'), at: three.start - 0.1 },
        { url: real('d-idea-to-one.mp4'), at: one, plays: one },
        { url: real('d-idea-to-notes.mp4'), at: asks, plays: asks + 0.3 },
      ],
        taps: [
          { at: ask.start + 4.05, spot: [0.845, 0.927], size: 0.026 },
          { at: builds + 0.4 / 1.1, spot: [0.38, 0.402], size: 0.026 },
          { at: builds + 1.15 / 1.1, spot: [0.5, 0.656], size: 0.026 },
          { at: builds + 1.95 / 1.1, spot: [0.5, 0.528], size: 0.026 },
          { at: builds + 2.8 / 1.1, spot: [0.7, 0.862], size: 0.026 },
          { at: builds + 4.95 / 1.1, spot: [0.046, 0.35], size: 0.026 },
        ],
      lit: (t) =>
        smooth((t - flies - 1.4) / 1) *
        (1 - 0.6 * smooth((t - when.screen) / 0.8) * (1 - smooth((t - closes) / 0.9))),
    })).pose((t) =>
      // It slides back on the desk, to make room for its parts, and for the name.
      inRoom({ ...work, z: work.z - 1.9 * smooth((t - leaves - 0.1) / 1.5), scale: LAPTOP })); // prettier-ignore

    // The same phone, now with the same app, held up before the desk.
    const plays = both.end + 0.4;
    const returns = closes + 0.7;
    add('phone', phone({
      takes: [
        { url: real('p-idea-notes.png'), at: 0 },
        { url: real('p-idea-play.mp4'), at: plays, plays },
        { url: real('p-idea-notes.png'), at: leaves + 1 },
      ],
      taps: [{ at: plays, spot: [0.128, 0.394] }],
    })).pose((t) => {
      const up = settling((t - rises) / 1.4) - smooth((t - leaves) / 0.9) + settling((t - returns) / 1.4);
      return inRoom({
        x: work.x + 1.36, y: DESK.y - 2.2 + 2.51 * up, z: work.z + 0.65, turn: -7,
        scale: up > 0.002 ? PHONE : 0,
      });
    }); // prettier-ignore

    add('parts', panes(real('d-idea-notes.png'), { ...when, closes })).pose(
      () =>
        inRoom({
          x: work.x - 0.42,
          y: DESK.y + 0.9,
          z: work.z - 2.6,
          scale: LAPTOP,
        }),
    );

    add('name', words('Connect', 0.35)).pose((t) => {
      const u = settling((t - last.start + 0.1) / 1.4);
      return {
        ...inRoom({
          x: work.x + 0.08,
          y: DESK.y + 1.47 + 0.06 * u,
          z: work.z - 1.1,
          scale: 1,
        }),
        seen: u,
      };
    });

    // One flight, from the armchair to the desk.
    const evenings = {
      x: TABLE.x + 0.1,
      y: 4.05,
      z: TABLE.z,
      turn: 9,
      tilt: 7,
      wide: 3.7,
      lens: 40,
      blur: 0.022,
    };
    const mornings = {
      x: DESK.x + 0.16,
      y: DESK.y + 0.85,
      z: work.z,
      turn: 0,
      tilt: 5,
      wide: 3.15,
      lens: 30,
      blur: 0.026,
    };
    // On the way the whole room, once, as night turns to morning.
    const whole = {
      x: 0.5,
      y: 6.6,
      z: -4,
      turn: 6,
      tilt: 11,
      wide: 25,
      lens: 38,
      blur: 0.06,
    };
    camera.fly(
      { at: 0, ...look(evenings) },
      { at: flies, ...look({ ...evenings, wide: 3.62, turn: 8 }) },
      { at: flies + 3.1, ...look(whole) },
      { at: lands, ...look({ ...mornings, focus: -0.5 }) },
      { at: rises, ...look({ ...mornings, focus: -0.5 }) },
      { at: rises + 1.2, ...look({ ...mornings, focus: 0.65 }) },
      { at: leaves, ...look({ ...mornings, focus: 0.65 }) },
      { at: leaves + 1, ...look({ ...mornings, focus: -1.9 }) },
      { at: closes, ...look({ ...mornings, focus: -1.9 }) },
      { at: returns + 1, ...look({ ...mornings, blur: 0.006, focus: 0.2 }) },
      {
        at: last.end + 5,
        ...look({ ...mornings, wide: 3.11, blur: 0.006, focus: 0.2 }),
      },
    );
  },
  { theme: () => START, daylight: (t) => lightAt(day, t) },
);
