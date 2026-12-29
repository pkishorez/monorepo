import { lightTheme } from '@kestack/film-toolkit';
import knock from '../sounds/land-wood.flac?url';
import { block, painted, sphere, story } from './kit.ts';

const TOP = 3.2;
const R = 0.65;
const START = -4.1;
const EDGE = -1.15;
const SPEED = 3.4;
const PULL = 15;
const FAR = 4.4;

/** What happens without the missing piece. */
const fall = (s: number) => {
  const reach = (EDGE - START) / SPEED + 0.35;
  if (s < reach) {
    // A gentle start, then one speed.
    const x = s < 0.7 ? (SPEED * s * s) / 1.4 : SPEED * (s - 0.35);
    return { x: START + x, y: TOP };
  }
  const f = s - reach;
  const down = Math.min(f, Math.sqrt((2 * TOP) / PULL));
  return {
    x: EDGE + Math.min(1.35, SPEED * 0.55 * down * 1.6),
    y: TOP - (PULL * down * down) / 2,
  };
};
const FELL = (EDGE - START) / SPEED + 0.35 + Math.sqrt((2 * TOP) / PULL);

const smooth = (u: number) => {
  const x = Math.min(1, Math.max(0, u));
  return x * x * x * (x * (x * 6 - 15) + 10);
};

export default story(
  'Rewind',
  {
    voice: 'am_michael',
    shot: { y: 2.5, turn: -40, tilt: 17, wide: 9.6 },
    theme: painted(lightTheme, {
      back: '#d5dbd3',
      ground: '#cdd4ca',
      clay: '#f7f5ee',
      amber: '#f2a900',
      green: '#2f6b4f',
    }),
  },
  ({ add, tell, rest, sound }) => {
    const wide = 5.6;
    add('left', block([wide, TOP, 2.4]), [EDGE - wide / 2, 0, 0]);
    add('right', block([wide, TOP, 2.4]), [1.15 + wide / 2, 0, 0]);
    const piece = add(
      'piece',
      block([2.26, 0.5, 2.4], { colour: 'green' }),
      [0, 12, 0],
    );
    const ball = add('ball', sphere(R * 2, 'amber'));
    let [first, back, again] = [99, 99, 99];
    const BACK = 1.7;
    ball.pose((t) => {
      if (t >= again) {
        const u = smooth((t - again) / 3.2);
        return { x: START + (FAR - START) * u, y: TOP };
      }
      if (t >= back) return fall(FELL * (1 - smooth((t - back) / BACK)));
      return fall(Math.max(0, t - first));
    });
    tell(
      'Watch this.',
      (on) => {
        first = on('this') + 0.2;
      },
      0,
    );
    sound(knock, first + FELL, 0.12);
    rest(FELL + 0.2);
    tell('Too late. It already ran.', undefined, 0.5);
    tell(
      'So let us go back.',
      (on) => {
        back = on('back');
      },
      0.7,
    );
    tell('An Effect waits right here.', undefined, 0.4);
    tell(
      'So you can still add the missing piece.',
      (on) => {
        const { end } = piece.travelTo([0, TOP - 0.5, 0], {
          at: on('add') - 0.2,
          lasts: 1.5,
          lean: false,
        });
        sound(knock, end - 0.15, 0.06);
      },
      0.5,
    );
    tell(
      'And now, run it.',
      (on) => {
        again = on('run') + 0.2;
      },
      0,
    );
    rest(3.1);
    tell('Same ball. New ending.');
  },
);
