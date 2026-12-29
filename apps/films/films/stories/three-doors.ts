import { lightTheme } from '@kestack/film-toolkit';
import thud from '../sounds/land-wood-big.flac?url';
import { block, painted, story, wall } from './kit.ts';

const OPEN = 1.75;
const DOORS = [
  { z: -6, asks: 'a number?' },
  { z: -15, asks: 'signed in?' },
  { z: -24, asks: 'server' },
] as const;

export default story(
  'You are the message',
  {
    voice: 'am_onyx',
    shot: { y: 2.6, tilt: 7, turn: 0, wide: 7.4 },
    theme: painted(lightTheme, {
      back: '#f6ddcf',
      ground: '#eab89f',
      clay: '#f0c3ac',
      grey: '#dd9a7c',
      sheet: '#fffaf5',
      dark: '#33211b',
    }),
  },
  ({ add, camera, tell, rest, sound }) => {
    const doors = DOORS.map(({ z, asks }) => {
      add(`frame ${asks}`, wall([20, 11.4, 0.9], { arch: OPEN }), [0, 0, z]);
      return add(
        `door ${asks}`,
        block([OPEN * 2 + 0.5, 7, 0.3], { colour: 'grey' }),
        [0, 0, z - 0.7],
      );
    });
    const signs = DOORS.map(({ z, asks }) =>
      add(
        `sign ${asks}`,
        block([2.9, 0.95, 0.2], { colour: 'sheet', text: asks, tall: 0.46 }),
        [0, 3.7, z - 0.35],
      ),
    );
    const you = add(
      'you',
      block([1.9, 1.9, 0.8], {
        colour: 'dark',
        text: '7',
        back: 'Ada',
        tall: 1,
      }),
    );
    // We walk behind it, a step later.
    camera.pose((t) => ({ z: you.at(Math.max(0, t - 0.15)).z - 1 }));
    const walk = (z: number, at: number, lasts: number) =>
      you.travelTo([0, 0, z], { at, lasts, lean: false });
    const open = (i: number, at: number) => {
      doors[i]!.sink({ at, lasts: 0.9 });
      signs[i]!.vanish({ at, lasts: 0.25 });
      sound(thud, at + 0.8, 0.05);
    };
    tell('You are a message. You carry one number.', undefined, 0.3);
    tell('At the first door, they ask: is it really a number?', (on) =>
      walk(-3.6, on('first') - 0.4, 1.8),
    );
    tell('It is.', (on) => open(0, on('is')), 0.5);
    tell('At the second: are you signed in?', (on) =>
      walk(-12.6, on('at') - 0.2, 2.2),
    );
    tell('You are.', (on) => open(1, on('are')), 0.5);
    tell(
      'Only then do you reach the server.',
      (on) => {
        walk(-21.6, on('only'), 2.2);
        open(2, on('server') + 0.2);
      },
      0.6,
    );
    tell('And you go home, as an answer.', (on) =>
      you.turnTo(180, { at: on('go') - 0.2, lasts: 1.4 }),
    );
    rest(1);
  },
);
