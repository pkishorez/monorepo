import {
  type Block,
  code,
  type Colour,
  custom,
  darkTheme,
  type Film,
  film,
  slab,
  type Studio,
  word,
} from '@kestack/film-toolkit';
import * as THREE from 'three';
import lift from '../sounds/lift.flac?url';
import slide from '../sounds/slide.flac?url';

/** Who asks. Who answers has the voice every film has. */
const ASKER = 'am_michael';

/** Words and code share one left margin. */
const LEFT = -5.15;
const HEAD = { top: 14.3, tall: 1.3, line: 1.4, z: -2 };
const CODE = { top: 9.9, z: -2 };

/** The one shape: a soft block with a word on it. */
const block = (
  text: string,
  [wide, tall, deep]: readonly [number, number, number],
  { colour, letters }: { colour: Colour; letters: number },
) =>
  custom({
    size: [wide, tall, deep],
    colour,
    build: (workshop) => {
      const object = new THREE.Group();
      const face = word(workshop, text, {
        tall: letters,
        fits: wide * 0.8,
        colour: colour === 'clay' ? 'dark' : 'paper',
        strong: true,
      });
      face.position.set(0, tall / 2, deep / 2 + 0.004);
      object.add(
        workshop.solid(
          slab([wide, tall, deep], {
            corner: Math.min(0.42, deep * 0.42),
            edge: 0.13,
          }),
          { colour, rough: 0.6 },
        ),
        face,
      );
      return { object };
    },
  });

/** Somebody or something that stays: a client, a server, a program. */
export const place = (text: string, wide = 3) =>
  block(text, [wide, 2.1, 1.8], { colour: 'clay', letters: 0.62 });

/** Something added to a program: it lifts what is there. */
export const LAYER = 1.2;
export const layer = (text: string, wide: number) =>
  block(text, [wide, LAYER, 1.8], { colour: 'clay', letters: 0.52 });

/** Something that moves from one place to another, or is handed over. */
export const thing = (text: string, colour: Colour = 'blue', wide = 0) =>
  block(
    text,
    [wide || Math.min(2.8, Math.max(1.5, text.length * 0.27 + 0.9)), 1.1, 0.8],
    { colour, letters: 0.56 },
  );

/** Words in the air, one line under the other. */
export const words = (
  lines: string,
  {
    tall = 0.56,
    colour = 'ink',
    strong = false,
    line = tall * 1.3,
    left = false,
  }: {
    tall?: number;
    colour?: Colour;
    strong?: boolean;
    line?: number;
    left?: boolean;
  } = {},
) => {
  const rows = lines.split('\n');
  const high = rows.length * line;
  return custom({
    size: [10, high, 0.02],
    fades: true,
    build: (workshop) => {
      const object = new THREE.Group();
      rows.forEach((row, i) => {
        const face = word(workshop, row, { tall, colour, strong });
        face.geometry.computeBoundingBox();
        const half = face.geometry.boundingBox?.max.x ?? 0;
        face.position.set(left ? half : 0, high - (i + 0.5) * line, 0);
        object.add(face);
      });
      return { object };
    },
  });
};

type During = NonNullable<Parameters<Studio['say']>[1]>;

const makeTalk = (studio: Studio) => {
  const { add, camera, chapter, rest, say, sound } = studio;
  type Placed = ReturnType<typeof add>;
  camera.stand({ x: 0, y: 5.6, z: 0, turn: 0, tilt: 11, wide: 12.6 });

  const text = add(
    'code',
    code({ lines: 8, columns: 36, size: 0.48, dim: 0.42, bare: true }),
    [0, 0, CODE.z],
  );
  text.pose(() => ({
    x: LEFT - 0.4 + text.block.size[0] / 2,
    y: CODE.top - text.block.size[1],
  }));

  /** When the last message has arrived. */
  let arrived = 0;
  let head: Placed | undefined;
  /** The other voice asks. Its question stays, as the title of the answer. */
  const ask = (question: string, title: string, during?: During) => {
    if (head) rest(0.6);
    chapter(title);
    const spoken = question.replaceAll('\n', ' ');
    say(
      spoken,
      (on) => {
        const at = on(spoken.split(' ')[0]!);
        const block = words(question, {
          ...HEAD,
          strong: true,
          left: true,
        });
        head?.vanish({ at: at - 0.3, lasts: 0.25 });
        head = add(question, block, [LEFT, HEAD.top - block.size[1], HEAD.z]);
        head.appear({ at, lasts: 0.7 });
        during?.(on);
      },
      ASKER,
    );
    rest(0.55);
  };
  const tell = (line: string, during?: During, pause = 0.65) => {
    const { end } = say(line, during ?? (() => {}));
    // Whoever speaks waits until what is on its way has arrived.
    rest(Math.max(pause, arrived - end + 0.3));
  };

  /** It comes up out of the floor. */
  const raise = <Moves>(
    what: Block<Moves>,
    name: string,
    x: number,
    at: number,
    z = 0,
  ) => {
    const placed = add(name, what, [x, 0, z]);
    placed.rise({ at });
    sound(lift, at, 0.05);
    return placed;
  };

  /** It comes out of one place and goes to another, slow in the middle. */
  const send = (
    label: string,
    [from, to]: readonly [number, number],
    wanted: number,
    { colour = 'blue', lasts = 2.1 }: { colour?: Colour; lasts?: number } = {},
  ) => {
    const at = Math.max(wanted, arrived + 0.1);
    const placed = add(label, thing(label, colour), [from, 0, 0]);
    placed.appear({ at, lasts: 0.03 });
    const { end } = placed.travelTo([to, 0, 0], {
      at: at + 0.03,
      lasts,
      linger: 0.16,
      lean: false,
    });
    arrived = end;
    sound(slide, at, 0.05);
    return { placed, end };
  };

  /** Goes over, and is taken in. */
  const pass = (...trip: Parameters<typeof send>) => {
    const { placed, end } = send(...trip);
    placed.vanish({ at: end, lasts: 0.03 });
    return end;
  };

  return { ...studio, ask, tell, raise, send, pass, code: text };
};

export type Talk = ReturnType<typeof makeTalk>;

/** A film in which one voice asks and another answers, on an empty stage. */
export const talk = (title: string, write: (talk: Talk) => void): Film =>
  film(title, (studio) => write(makeTalk(studio)), {
    shape: 'tall',
    theme: (base) => {
      const dark = base.name === darkTheme.name;
      const [ink, quiet, accent] = dark
        ? ['#f4f4f5', '#8b8b93', '#8fb0ff']
        : ['#1c1b1a', '#7c7873', '#1447e6'];
      return {
        ...base,
        ...(!dark && {
          back: '#ececed',
          ground: '#dcdddf',
          fall: 0.05,
        }),
        colours: {
          ...base.colours,
          ink,
          grey: quiet,
          clay: dark ? '#b2b3b5' : '#f0eeeb',
          red: dark ? '#e03a4c' : '#e0303f',
          codeText: ink,
          codeName: ink,
          codeQuiet: quiet,
          codeKeyword: quiet,
          codeString: accent,
          codeValue: accent,
        },
      };
    },
  });
