import { launch, settling, smooth } from '../kit.ts';
import { laptop, phone, words } from '../heaven.ts';
import { type Days, days, miniature } from './days.ts';
import { home } from './home.ts';
import { pin } from './label.ts';
import { HOME, METRES, RAILS, TUNNEL } from './land.ts';
import { STATION, train } from './railway.ts';
import { DESK, LAMP, lampShade, lightOnly, lying, pool } from './room.ts';
import {
  inFront,
  inRoom,
  pullBack,
  REST,
  SEAT,
  through,
  visit,
} from './shot.ts';
import { highAir } from './sky.ts';
import { country } from './town.ts';
import music from '../../sounds/leave-the-desk-score.m4a?url';
import pocket from './pocket.png?url';
import work from './work.png?url';

const files = import.meta.glob<string>('../screens/*', {
  query: '?url',
  import: 'default',
  eager: true,
});
const real = (name: string) => files[`../screens/${name}`]!;

/** True sizes: a laptop 34 centimetres wide, and a phone 15 high. */
const LAPTOP = 0.34 / 6.3 / METRES;
const PHONE = 0.15 / 4.03 / METRES;
/** Held up before the view, both are so many times nearer to the eye. */
const HELD = 28.5;

let light: Days = days([{ at: 0, look: 'day' }]);

export default launch(
  'Leave the desk',
  ({ add, camera, chapter, rest, sound, tell }) => {
    sound(music, 0, 0.42);
    // The desk
    chapter('The desk');
    rest(1);
    tell('You know this view.');
    rest(0.7);
    const race = tell("The sun moves. The days move. You don't.");
    rest(2.2);
    const calm = tell(
      'Because everything you work with lives in this one machine.',
    );
    rest(0.6);
    let buzzes = 0;
    tell('And the phone in your pocket can only do a little of it.', (on) => {
      buzzes = on('phone');
    });
    rest(0.9);
    const stay = tell('So you stay.');
    rest(1.6);

    chapter('Out');
    let goes = 0;
    const out = tell(
      'But what if you could go, and your computer kept working?',
      (on) => {
        goes = on('go') - 0.4;
      },
    );
    rest(4.4);
    const settles = out.end + 4.1;

    chapter('On the way');
    const name = tell('This is Connect.');
    rest(0.8);
    let rises = 0;
    tell(
      'Your apps stay at home, on your own computer. Their screens come with you.',
      (on) => {
        rises = on('Their') - 0.8;
      },
    );
    rest(0.9);
    let sees = 0;
    let sends = 0;
    tell('See something on the way? Send it home.', (on) => {
      sees = on('something');
      sends = on('Send') + 0.1;
    });
    rest(1.6);
    let machine = 0;
    const works = tell(
      'Your computer does the heavy work, while you look out of the window.',
      (on) => {
        machine = on('computer') - 0.6;
      },
    );
    rest(1.6);
    let enters = 0;
    let ready = 0;
    const arrives = tell(
      "By the time you reach the tunnel, it's on your phone.",
      (on) => {
        enters = on('tunnel');
        ready = on('phone');
      },
    );
    rest(1);
    const signal = tell('No signal. It plays anyway.');
    rest(3.4);
    let ticks = 0;
    const tick = tell(
      "Tick it off here, and it's done at home, the same second.",
      (on) => {
        ticks = on('here');
      },
    );
    rest(2);

    chapter('Home');
    const evening = tell(
      "The light is still on. The work gets done. And you're not there.",
    );
    rest(2.2);
    const last = tell('Connect. Leave the desk.');
    rest(3.2);
    add('end', words('.', 0.1), [0, -9]).rise({ lasts: 0.3 });

    // Two days in the window, then one long way from evening to evening.
    const r = race.start;
    const day = (calm.start - 0.2 - r) / 2;
    light = days([
      { at: 0, look: 'day', sun: [150, 30] },
      { at: r, look: 'day', sun: [158, 32] },
      { at: r + day * 0.34, look: 'dusk' },
      { at: r + day * 0.48, look: 'night' },
      { at: r + day * 0.62, look: 'night', sun: [118, 6] },
      { at: r + day * 0.78, look: 'dawn' },
      { at: r + day, look: 'day', sun: [160, 32] },
      { at: r + day * 1.34, look: 'dusk' },
      { at: r + day * 1.48, look: 'night' },
      { at: r + day * 1.62, look: 'night', sun: [118, 6] },
      { at: r + day * 1.78, look: 'dawn' },
      { at: calm.start + 0.6, look: 'day', sun: [156, 30] },
      { at: buzzes - 0.5, look: 'day', sun: [190, 26] },
      { at: stay.start - 0.3, look: 'dusk' },
      { at: stay.end + 0.2, look: 'evening' },
      { at: goes - 0.1, look: 'evening', sun: [-72, 6] },
      { at: goes + 3, look: 'sunrise' },
      { at: settles, look: 'morning' },
      { at: enters + 0.4, look: 'morning', sun: [-50, 34] },
      { at: signal.start + 0.1, look: 'tunnel' },
      { at: signal.end + 1.8, look: 'tunnel' },
      { at: signal.end + 3.4, look: 'golden' },
      { at: tick.end + 0.4, look: 'golden' },
      { at: evening.start + 2.4, look: 'blue' },
    ]);
    const { lamps, high } = light;

    add(
      'day air',
      highAir('#5fbdb6', (t) => high(t)[0]),
    );
    add(
      'night air',
      highAir('#2f3f6c', (t) => high(t)[1]),
    );
    add('country', country(lamps));
    // From outside, the lit window tells where the computer is.
    const outside = settles - 2.6;
    const busy = through([
      [machine, 0], [machine + 1, 1], [works.end, 1], [arrives.start, 0],
      [evening.start, 0], [evening.start + 2, 1],
    ]); // prettier-ignore
    add(
      'home',
      home(
        (t) =>
          smooth((t - outside) / 1.8) *
          Math.min(1, 0.6 + 0.4 * busy(t) + 0.4 * lamps(t)),
      ),
      [HOME.x, HOME.y, HOME.z],
    );
    // The pin names the computer, except while the phone is all there is to see.
    const named = (t: number) =>
      smooth(t - settles - 0.3) * (1 - smooth(t - (ready - 1.9))) +
      smooth(t - tick.end - 2) * (1 - smooth(t - last.start + 1));
    add('pin', pin('Home Mac', named), [HOME.x - 0.3, HOME.y + 2.02, HOME.z]);

    // The room: the light of its lamp, and a laptop that never moves.
    const lampTop = DESK.y + LAMP.y - 0.08;
    add('shade', lampShade(lamps), inRoom(LAMP.x, lampTop, LAMP.z)).pose(
      () => ({ scale: 0.31 / METRES }),
    );
    add(
      'pool',
      pool(lamps),
      inRoom(LAMP.x + 0.12, DESK.y + 0.003, LAMP.z + 0.16),
    ).pose(() => ({ scale: 1.1 / METRES }));
    add(
      'lamplight',
      lightOnly(2, '#ffb163'),
      inRoom(LAMP.x, lampTop, LAMP.z + 0.05),
    ).pose((t) => ({ glow: 0.5 * lamps(t) }));
    add(
      'screenlight',
      lightOnly(1.6, '#fff1dc'),
      inRoom(0, DESK.y + 0.16, -1.36),
    ).pose((t) => ({ glow: 0.15 + 0.2 * lamps(t) }));
    add(
      'laptop',
      laptop({
        takes: [
          { url: work, at: 0 },
          { url: real('d-home.png'), at: name.start },
        ],
      }),
      inRoom(0, DESK.y, -1.5),
    ).pose(() => ({ scale: LAPTOP, turn: 4 }));
    add(
      'resting phone',
      lying(
        phone({
          takes: [{ url: pocket, at: 0 }],
          lit: (t) =>
            smooth((t - buzzes) / 0.5) * (1 - smooth((t - stay.start) / 0.8)),
        }),
      ),
      inRoom(0.3, DESK.y, -1.24),
    ).pose(() => ({ turn: -14, scale: PHONE }));

    // The train sets off, and its nose is in the tunnel on the word. Much later
    // it is far away, on the other side of the town.
    const setsOff = name.start - 0.2;
    const speed =
      (TUNNEL.goesIn - 3.4 - STATION) / (enters - 0.3 - setsOff - 1);
    const comesOut = signal.end + 1.4;
    const onwards = through([
      [comesOut, TUNNEL.comesOut - 5],
      [last.end + 5, RAILS.near(0.5, -26.4).s],
    ]);
    const gone = (t: number) => {
      if (t > comesOut) return onwards(t);
      const rolls = Math.max(0, t - setsOff);
      const far = speed * (rolls < 2 ? rolls ** 2 / 4 : rolls - 1);
      // Into the dark it hurries, so all of it is inside when the light goes.
      const hurries = 1.1 * Math.max(0, t - enters) ** 2;
      return Math.min(STATION + far + hurries, TUNNEL.goesIn + 5);
    };
    add('train', train(gone, lamps));

    // The phone that is aboard, and the computer that is not.
    const up = (at: ReturnType<typeof inFront>, seen: number) => ({
      ...at,
      y: at.y - 3 * (1 - seen),
    });
    const opens = rises + 1.6;
    const adds = sees + 0.2;
    const [returns, plays] = [ready - 1.9, signal.start + 1.3];
    const todos = tick.start - 1.2;
    const leaves = tick.end + 0.7;
    const held = inFront(0.74, -0.7, 3.3);
    add(
      'phone',
      phone({
        takes: [
          { url: real('p-home.png'), at: 0 },
          { url: real('p-open-library.mp4'), at: opens, plays: opens },
          { url: real('p-add-open.mp4'), at: adds, plays: adds },
          {
            url: real('p-add-send.mp4'),
            at: adds + 0.6,
            plays: adds + 0.7,
            speed: 1.35 / (sends - adds - 0.7),
          },
          {
            url: real('p-open-video-kept.mp4'),
            at: machine + 2,
            plays: ready + 0.1,
          },
          { url: real('p-play-kept.mp4'), at: plays, plays },
          { url: real('p-open-todos.mp4'), at: todos, plays: todos },
          { url: real('p-tick.mp4'), at: todos + 0.8, plays: ticks },
        ],
        taps: [
          { at: opens, spot: [0.334, 0.945] },
          { at: adds, spot: [0.87, 0.06] },
          { at: sends, spot: [0.68, 0.33] },
          { at: ready + 0.1, spot: [0.494, 0.168] },
          { at: plays, spot: [0.066, 0.29] },
          { at: todos, spot: [0.519, 0.945] },
          { at: ticks, spot: [0.062, 0.153] },
        ],
      }),
    ).pose((t) => {
      const seen = visit(t, rises, machine - 0.9) + visit(t, returns, leaves);
      return {
        ...up(held, seen),
        turn: -9 + 1.2 * Math.sin(t * 0.5),
        scale: seen > 0.001 ? PHONE * HELD : 0,
      };
    });
    const beside = inFront(-0.22, -0.62, 4.4);
    const alone = inFront(0.36, -0.6, 5.2);
    add(
      'computer',
      laptop({
        takes: [
          {
            url: real('d-download.mp4'),
            at: 0,
            plays: machine + 0.8,
            speed: 1.2,
          },
          { url: real('d-tick.mp4'), at: arrives.start, plays: ticks },
        ],
      }),
    ).pose((t) => {
      const [first, second] = [
        visit(t, machine, works.end + 0.2),
        visit(t, tick.start - 1, leaves),
      ];
      return {
        ...up(t < arrives.end ? alone : beside, first + second),
        turn: t < arrives.end ? -8 : 5,
        scale: first + second > 0.001 ? LAPTOP * HELD : 0,
      };
    });

    add('name', words('Connect', 3), [0, 0]).pose((t) => {
      const u = settling((t - last.start + 0.1) / 1.4);
      return { ...inFront(0.42, 0.46 + 0.03 * u, 36), seen: u };
    });

    // What is held up is sharp, and then the town is soft.
    const sharp = { blur: 0.024, focus: 38.1 };
    const wide = { blur: 0.16, focus: 1 };
    const laid = { blur: 0.026, focus: 36.3 };
    const both = { blur: 0.012, focus: 37.6 };
    camera.fly(
      { at: 0, ...SEAT, blur: 0.0018, focus: 0 },
      ...pullBack(goes, settles),
      { at: rises, ...wide },
      { at: rises + 1.6, ...sharp },
      { at: machine - 0.9, ...sharp },
      { at: machine, ...wide },
      { at: machine + 1.4, ...laid },
      { at: works.end, ...laid },
      { at: arrives.start, ...wide },
      { at: returns + 0.2, ...wide },
      { at: returns + 1.7, ...sharp },
      { at: signal.end + 1, ...sharp },
      { at: todos, ...both },
      // Only now, with nothing held up, the camera may drift a little.
      { at: leaves, wide: REST.wide, ...both },
      { at: leaves + 1.4, ...wide },
      {
        at: last.end + 4,
        ...REST,
        wide: REST.wide - 0.6,
        blur: 0.12,
        focus: 1,
      },
    );
  },
  { theme: miniature, daylight: (t, theme) => light.daylight(t, theme) },
);
