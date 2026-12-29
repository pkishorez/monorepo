import { film } from '@kestack/film-toolkit';
import music from '../sounds/connect-score.m4a?url';
import { cloud, desk, heaven, laptop, phone, tile, words } from './heaven.ts';
import { TILES } from './tiles.ts';

const VOICE = 'Iapetus';

const files = import.meta.glob<string>('./screens/*', {
  query: '?url',
  import: 'default',
  eager: true,
});
const real = (name: string) => files[`./screens/${name}`]!;

const clamp = (u: number) => Math.min(1, Math.max(0, u));
const smooth = (u: number) => clamp(u) ** 2 * (3 - 2 * clamp(u));
const settling = (u: number) => 1 - (1 - clamp(u)) ** 3;

interface Place {
  readonly at: number;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly turn: number;
}

/** Goes from place to place, slowing down at each. */
const along = (places: readonly Place[]) => (t: number) => {
  const next = places.findIndex(({ at }) => at > t);
  const [a, b] =
    next < 0
      ? [places.at(-1)!, places.at(-1)!]
      : [places[Math.max(0, next - 1)]!, places[next]!];
  const u = a === b ? 0 : smooth((t - a.at) / (b.at - a.at));
  const mix = (key: 'x' | 'y' | 'z' | 'turn') => a[key] + (b[key] - a[key]) * u;
  return { x: mix('x'), y: mix('y'), z: mix('z'), turn: mix('turn') };
};

/** Where home is, and where the phone goes. */
const HOME = { x: -1.35, y: 3, z: -0.8, turn: 13 };
const BESIDE = { x: 3.5, y: 3.08, z: 0.9, turn: -13 };
const HELD = { x: -0.7, y: 6.5, z: 44.2, turn: -14 };
const TRAIN = { x: -16, y: 7, z: 44, turn: -14 };
const TRAIN_END = { x: -21, y: 7, z: 44, turn: -14 };
const SKY = { x: -9, y: 21, z: 40, turn: -14 };
const FAR = { x: 8.7, y: 20.2, z: 52.6, turn: -18 };

export default film(
  'Connect',
  ({ add, camera, chapter, rest, say, sound }) => {
    sound(music, 0, 0.42);
    const tell = (line: string, during: Parameters<typeof say>[1] = () => {}) =>
      say(line, during, VOICE);

    chapter('At home');
    rest(1.2);
    const hook = tell('The most powerful thing you own is sitting on a desk.');
    rest(0.35);
    let dims = 0;
    const alone = tell("And it only works when you're there.", (on) => {
      dims = on('there');
    });
    rest(0.9);
    const turn = tell('What if it came with you?');
    rest(1.9);

    chapter('Connect');
    const name = tell('This is Connect.');
    rest(0.5);
    let opens = 0;
    const both = tell(
      'Your apps run on your own computer, and open on your phone.',
      (on) => {
        opens = on('phone') + 0.75;
      },
    );
    rest(2.6);
    let ticks = 0;
    const tick = tell("Tick it here. It's done there.", (on) => {
      ticks = on('here') + 0.1;
    });
    rest(2.6);

    chapter('Away');
    let adds = 0;
    const send = tell('Send it a job from the train.', (on) => {
      adds = on('it');
    });
    const pastes = adds + 1;
    const sends = Math.max(pastes + 1, send.end + 0.1);
    rest(2.3);
    const works = tell('Home does the work.');
    rest(4);
    const ready = tell("By your stop, it's ready.");
    const watches = ready.end + 0.25;
    rest(7.8);

    chapter('Your ideas');
    let makes = 0;
    const idea = tell('Have an idea? Make it an app.', (on) => {
      makes = on('make') - 0.1;
    });
    rest(2.6);
    const far = tell(
      'Use it from anywhere in the world, as long as your computer is on.',
    );
    rest(1.7);

    chapter('Everywhere');
    const last = tell('Connect. Your computer, everywhere.');
    rest(3.4);
    add('end', words('.', 0.1), [0, -9]).rise({ lasts: 0.3 });

    const rises = turn.start - 0.5;
    const lands = turn.end + 2.1;
    const lifts = tick.end + 0.7;
    const away = send.start + 0.2;
    const dives = sends + 0.7;
    const inside = works.start + 0.2;
    const leaves = ready.start - 1.6;
    const plays = watches + 1.1;
    const falls = idea.start - 2;
    const gathers = idea.end + 1;
    const returns = last.start - 1.6;

    add('desk', desk());
    add(
      'laptop',
      laptop({
        takes: [
          { url: real('d-home.png'), at: 0 },
          { url: real('d-tick.mp4'), at: opens, plays: ticks + 0.18 },
          {
            url: real('d-download.mp4'),
            at: away,
            plays: inside - 0.6,
            speed: 1.15,
          },
          { url: real('d-home.png'), at: watches },
        ],
        lit: (t) =>
          t < name.start
            ? 1 - smooth((t - dims) / 0.6)
            : smooth((t - name.start) / 0.7),
      }),
      [HOME.x, HOME.y, HOME.z],
    ).pose(() => ({ turn: HOME.turn }));

    const place = along([
      { at: rises, ...HELD, y: 1.4 },
      { at: turn.end - 0.5, ...HELD },
      { at: lands, ...BESIDE, y: 3.35 },
      { at: opens - 0.4, ...BESIDE },
      { at: lifts, ...BESIDE },
      { at: away, ...TRAIN },
      { at: dives + 1.4, ...TRAIN_END },
      { at: inside + 0.6, ...SKY },
      { at: falls - 0.1, ...SKY, turn: -10 },
      { at: falls + 1.1, ...SKY, x: -13, y: 30 },
      { at: falls + 2.4, ...FAR },
      { at: returns, ...FAR, turn: -12 },
      { at: last.start + 0.2, ...BESIDE },
    ]);
    add(
      'phone',
      phone({
        takes: [
          { url: real('p-home.png'), at: 0 },
          { url: real('p-open-todos.mp4'), at: opens, plays: opens },
          { url: real('p-tick.mp4'), at: opens + 0.8, plays: ticks },
          { url: real('p-open-library.mp4'), at: lifts, plays: lifts },
          { url: real('p-add-open.mp4'), at: adds, plays: adds },
          {
            url: real('p-add-send.mp4'),
            at: adds + 0.6,
            plays: pastes - 0.5,
            speed: 0.9 / (sends - pastes),
          },
          { url: real('p-open-video.mp4'), at: inside, plays: watches },
          { url: real('p-play.mp4'), at: plays, plays, speed: 1.15 },
          { url: real('p-home.png'), at: falls + 1.4 },
        ],
        taps: [
          { at: opens, spot: [0.519, 0.945] },
          { at: ticks, spot: [0.062, 0.153] },
          { at: lifts, spot: [0.334, 0.945] },
          { at: adds, spot: [0.87, 0.06] },
          { at: sends, spot: [0.68, 0.33] },
          { at: watches, spot: [0.494, 0.168] },
          { at: plays, spot: [0.066, 0.29] },
        ],
      }),
    ).pose((t) => ({ ...place(t), scale: t < rises ? 0 : 1 }));

    // Clouds on the way, and around the phone when it is far.
    const clouds = [
      [-34, 4.5, 30, 1.5], [-12, 3, 26, 1.2], [-15, 19.6, 34, 1.5],
      [-1, 20.6, 30, 1.8], [-8.4, 18.6, 41.6, 0.8], [-3, 9, 30, 1.7],
      [17, 10, 26, 2], [8.6, 17.9, 54.4, 0.8],
    ] as const; // prettier-ignore
    clouds.forEach(([x, y, z, scale], i) =>
      add(`cloud ${i + 1}`, cloud(i + 2, 9), [x, y, z]).pose((t) => ({
        x: x + t * 0.05,
        turn: -10,
        scale,
      })),
    );

    // Out of the computer, and later into the phone.
    const [sin, cos] = [
      Math.sin((HOME.turn * Math.PI) / 180),
      Math.cos((HOME.turn * Math.PI) / 180),
    ];
    TILES.forEach(([title, x, y, paths], i) => {
      const from = { x: HOME.x, y: HOME.y + 1.7, z: HOME.z };
      const at = {
        x: HOME.x + x * cos + 0.5 * sin,
        y: HOME.y + y,
        z: HOME.z - x * sin + 0.5 * cos,
      };
      const starts = makes + i * 0.17;
      const goes = gathers + i * 0.09;
      add(title, tile(paths, title)).pose((t) => {
        const out = settling((t - starts) / 1.3);
        const u = smooth((t - goes) / 2);
        const to = place(t);
        const mix = (key: 'x' | 'y' | 'z') => {
          const here = from[key] + (at[key] - from[key]) * out;
          const there = to[key] + (key === 'y' ? 1.6 : key === 'z' ? -0.4 : 0);
          return here + (there - here) * u;
        };
        return {
          x: mix('x'),
          y: mix('y'),
          z: mix('z'),
          turn: HOME.turn,
          scale: t < starts || u >= 1 ? 0 : (0.25 + 0.75 * out) * (1 - 0.9 * u),
        };
      });
    });

    add('name', words('Connect', 1.7)).pose((t) => {
      const u = settling((t - last.start + 0.1) / 1.2);
      return { x: 0.7, y: 7.9 + 0.35 * u, z: -1.4, seen: u };
    });

    const front = { turn: 2, tilt: 5 };
    camera.fly(
      { at: 0, x: -1.6, y: 5, z: 0, turn: 30, tilt: 7, wide: 8.4, lens: 26 },
      { at: hook.end - 0.6, x: -1, y: 4.5, z: 0, turn: -12, tilt: 8, wide: 14.5, lens: 26 },
      // You leave.
      { at: alone.end + 0.4, x: 4, y: 5, z: 0, turn: -12, tilt: 5, wide: 46, lens: 26 },
      { at: turn.end - 0.1, x: 3.6, y: 5, z: 0, turn: -8, tilt: 4.6, wide: 45, lens: 26 },
      // And you are back, both of them on the desk.
      { at: lands, x: 0.6, y: 4.9, z: 0, ...front, wide: 12.6, lens: 26 },
      { at: both.end - 1.1, x: 0.3, y: 4.9, z: 0, turn: 5, tilt: 5, wide: 11.6, lens: 26 },
      { at: opens + 0.1, x: 3.2, y: 4.9, z: 0.9, turn: -8, tilt: 3, wide: 8.4, lens: 26 },
      { at: opens + 1.1, x: 3.1, y: 5, z: 0.9, turn: -7, tilt: 3, wide: 8.2, lens: 26 },
      { at: ticks - 0.2, x: 1.2, y: 5.2, z: 0, turn: 0, tilt: 4, wide: 9.4, lens: 26 },
      { at: lifts, x: 1.05, y: 5.2, z: 0, turn: 3, tilt: 4, wide: 9.2, lens: 26 },
      // On the train.
      { at: away, x: TRAIN.x + 2.6, y: 9, z: TRAIN.z, turn: -20, tilt: 3, wide: 10.4, lens: 30 },
      { at: dives, x: TRAIN_END.x + 3.4, y: 9, z: TRAIN.z, turn: -20, tilt: 3, wide: 10, lens: 30 },
      // Home does the work.
      { at: inside + 0.3, x: -1.3, y: 5.8, z: -1, turn: 9, tilt: 4, wide: 7.2, lens: 30 },
      { at: leaves, x: -1.3, y: 6, z: -1, turn: 15, tilt: 4, wide: 6, lens: 30 },
      { at: ready.start + 0.7, x: SKY.x, y: SKY.y + 2, z: SKY.z, turn: -22, tilt: 2, wide: 9.4, lens: 30 },
      { at: plays + 0.6, x: SKY.x, y: SKY.y + 2.5, z: SKY.z, turn: -14, tilt: 2, wide: 6.4, lens: 30 },
      { at: falls, x: SKY.x, y: SKY.y + 2.6, z: SKY.z, turn: -7, tilt: 2, wide: 5.6, lens: 30 },
      // Your own ideas.
      { at: idea.start + 0.6, x: HOME.x, y: 6.6, z: 0, turn: 13, tilt: 5, wide: 15.5, lens: 28 },
      { at: gathers, x: HOME.x, y: 6.8, z: 0, turn: 10, tilt: 5, wide: 16.5, lens: 28 },
      // From anywhere.
      { at: far.start + 1.1, x: 6.4, y: 21.9, z: 52, turn: -10, tilt: 15, wide: 11.5, lens: 36 },
      { at: returns, x: 5.6, y: 21.9, z: 52, turn: -5, tilt: 15.5, wide: 12.6, lens: 36 },
      { at: last.start + 0.9, x: 0.6, y: 6.3, z: 0, turn: 0, tilt: 4, wide: 18, lens: 26 },
      { at: last.end + 4, x: 0.6, y: 6.3, z: 0, turn: 0, tilt: 4, wide: 19.4, lens: 26 },
    ); // prettier-ignore
  },
  { theme: heaven },
);
