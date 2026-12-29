import {
  type Colour,
  custom,
  type Film,
  film,
  slab,
  type Studio,
  type Theme,
  word,
} from '@kestack/film-toolkit';
import * as THREE from 'three';
import room from '../sounds/room.m4a?url';

type Size = readonly [number, number, number];
type Shop = Parameters<Parameters<typeof custom>[0]['build']>[0];

interface Look {
  readonly voice: string;
  readonly shot: Partial<Parameters<Studio['camera']['stand']>[0]>;
  readonly theme?: (base: Theme) => Theme;
  readonly onWall?: boolean;
}

type During = Parameters<Studio['say']>[1];

/** Ten to twenty seconds, told by one voice in a quiet room. */
export const story = (
  title: string,
  { voice, shot, theme, onWall = false }: Look,
  write: (
    studio: Omit<Studio, 'say'> & {
      readonly tell: (line: string, during?: During, pause?: number) => void;
    },
  ) => void,
): Film =>
  film(
    title,
    (studio) => {
      studio.camera.stand({ x: 0, z: 0, turn: 0, ...shot });
      for (const at of [0, 8.4, 16.8]) studio.sound(room, at, 0.4);
      write({
        ...studio,
        tell: (line, during = () => {}, pause = 0.35) => {
          studio.say(line, during, voice);
          studio.rest(pause);
        },
      });
    },
    { shape: 'tall', onWall, ...(theme && { theme }) },
  );

/** The colours of a room, whatever the viewer's theme is. */
export const painted =
  (
    base: Theme,
    {
      back,
      ground,
      ...colours
    }: Partial<Record<Colour, string>> & {
      readonly back: string;
      readonly ground: string;
    },
  ) =>
  (): Theme => ({
    ...base,
    back,
    ground,
    colours: { ...base.colours, ...colours },
  });

/** Anything built from solid parts, and what each part does over time. */
export const model = (
  size: Size,
  build: (shop: Shop, group: THREE.Group) => ((t: number) => void) | undefined,
  colour: Colour = 'clay',
) =>
  custom({
    size,
    colour,
    build: (shop) => {
      const object = new THREE.Group();
      const frame = build(shop, object);
      return frame ? { object, frame } : { object };
    },
  });

/** One soft block, with words on its front if there are any. */
export const block = (
  size: Size,
  {
    colour = 'clay',
    text,
    tall = 0.5,
    back,
  }: { colour?: Colour; text?: string; tall?: number; back?: string } = {},
) =>
  model(
    size,
    (shop, group) => {
      const [wide, high, deep] = size;
      group.add(
        shop.solid(
          slab(size, {
            corner: Math.min(0.3, deep * 0.45),
            edge: Math.min(0.1, deep * 0.3),
          }),
          { colour, rough: 0.6 },
        ),
      );
      const ink = colour === 'clay' || colour === 'sheet' ? 'dark' : 'paper';
      for (const [face, turn] of [
        [text, 0],
        [back, Math.PI],
      ] as const) {
        if (!face) continue;
        const print = word(shop, face, {
          tall,
          fits: wide * 0.84,
          colour: ink,
          strong: true,
        });
        print.position.set(0, high / 2, (deep / 2 + 0.005) * (turn ? -1 : 1));
        print.rotation.y = turn;
        group.add(print);
      }
      return undefined;
    },
    colour,
  );

const round = (radius: number, tall: number) => {
  const edge = 0.08;
  const side = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(radius - edge, 0),
    ...Array.from({ length: 9 }, (_, i) => {
      const a = -Math.PI / 2 + (i / 8) * (Math.PI / 2);
      return new THREE.Vector2(
        radius - edge + Math.cos(a) * edge,
        edge + Math.sin(a) * edge,
      );
    }),
    ...Array.from({ length: 9 }, (_, i) => {
      const a = (i / 8) * (Math.PI / 2);
      return new THREE.Vector2(
        radius - edge + Math.cos(a) * edge,
        tall - edge + Math.sin(a) * edge,
      );
    }),
    new THREE.Vector2(0, tall),
  ];
  return new THREE.LatheGeometry(side, 96);
};
export { round };

/** A wall with an opening: an arch down to the floor, or a round hole. */
export const wall = (
  [wide, high, deep]: Size,
  opening: { arch: number } | { hole: number; up: number },
) =>
  model([wide, high, deep], (shop, group) => {
    const edge = 0.09;
    const [w, h, c] = [wide / 2 - edge, high - edge, 0.3];
    const face = new THREE.Shape();
    if ('arch' in opening) {
      const r = opening.arch + edge;
      face.moveTo(-w, edge);
      face.lineTo(-w, h - c);
      face.absarc(-w + c, h - c, c, Math.PI, Math.PI / 2, true);
      face.lineTo(w - c, h);
      face.absarc(w - c, h - c, c, Math.PI / 2, 0, true);
      face.lineTo(w, edge);
      face.lineTo(r, edge);
      face.lineTo(r, high * 0.42);
      face.absarc(0, high * 0.42, r, 0, Math.PI, false);
      face.lineTo(-r, edge);
      face.closePath();
    } else {
      face.moveTo(-w, edge);
      face.lineTo(-w, h - c);
      face.absarc(-w + c, h - c, c, Math.PI, Math.PI / 2, true);
      face.lineTo(w - c, h);
      face.absarc(w - c, h - c, c, Math.PI / 2, 0, true);
      face.lineTo(w, edge);
      face.closePath();
      const hole = new THREE.Path();
      hole.absarc(0, opening.up, opening.hole + edge, 0, Math.PI * 2, false);
      face.holes.push(hole);
    }
    group.add(
      shop.solid(
        new THREE.ExtrudeGeometry(face, {
          depth: deep - edge * 2,
          bevelSize: edge,
          bevelThickness: edge,
          bevelSegments: 6,
          curveSegments: 48,
        }).translate(0, 0, -deep / 2 + edge),
        { colour: 'clay', rough: 0.6 },
      ),
    );
    return undefined;
  });

/** A ball, as wide as asked. */
export const sphere = (wide: number, colour: Colour) =>
  model(
    [wide, wide, wide],
    (shop, group) => {
      group.add(
        shop.solid(
          new THREE.SphereGeometry(wide / 2, 96, 64).translate(0, wide / 2, 0),
          { colour, rough: 0.5 },
        ),
      );
      return undefined;
    },
    colour,
  );
