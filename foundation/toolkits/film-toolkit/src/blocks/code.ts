import * as THREE from 'three';
import type { Colour } from '../theme/index.ts';
import type { Block, Workshop } from './block.ts';
import { LETTER_ROOM, letters } from './parts/letters.ts';
import { printOn } from './parts/on-colour.ts';
import { panel, PANEL_DEEP } from './parts/panel.ts';
import { type CodeMoves, makeMoves } from './code/moves.ts';

const LINE = 1.6;
const ADVANCE = 0.6;
const EDGE = 0.4;
const TITLE = 1.9;
const BAND = 0.24;

const pill = (long: number, tall: number, corner: number) => {
  const shape = new THREE.Shape();
  shape.moveTo(-long / 2 + corner, -tall / 2);
  shape.absarc(long / 2 - corner, -tall / 2 + corner, corner, -Math.PI / 2, 0);
  shape.absarc(long / 2 - corner, tall / 2 - corner, corner, 0, Math.PI / 2);
  shape.absarc(
    -long / 2 + corner,
    tall / 2 - corner,
    corner,
    Math.PI / 2,
    Math.PI,
  );
  shape.absarc(
    -long / 2 + corner,
    -tall / 2 + corner,
    corner,
    Math.PI,
    Math.PI * 1.5,
  );
  return new THREE.ShapeGeometry(shape, 12);
};

const makePill = (
  { print }: Workshop,
  long: number,
  size: number,
  colour: Colour,
) => {
  const blank = new THREE.DataTexture(new Uint8Array(4).fill(255), 1, 1);
  blank.needsUpdate = true;
  return print(
    pill(long, size * 1.36, size * 0.26),
    { as: 'ink', map: blank },
    colour,
  );
};

const makeWord = (
  workshop: Workshop,
  text: string,
  size: number,
  { ink: inked, chip }: { readonly ink: Colour; readonly chip?: Colour },
) => {
  const { print, fade } = workshop;
  const group = new THREE.Group();
  const { map, ratio } = letters(text, 'code');
  const high = size * LETTER_ROOM;
  const ink = print(
    new THREE.PlaneGeometry(high * ratio, high),
    { as: 'ink', map },
    chip ? printOn(chip) : inked,
  );
  ink.position.z = 0.008;
  ink.renderOrder = 2;
  group.add(ink);
  const back =
    chip &&
    makePill(workshop, size * (text.length * ADVANCE + 0.12), size, chip);
  if (back) {
    back.renderOrder = 1;
    group.add(back);
  }
  return {
    group,
    show: (seen: number) => {
      group.visible = seen > 0.002;
      fade(ink, seen);
      if (back) fade(back, seen);
    },
  };
};

export const code = ({
  lines,
  columns,
  size = 0.35,
  dim = 0.32,
  colours = {},
  title,
  sound,
  bare = false,
}: {
  readonly lines: number;
  readonly columns: number;
  readonly size?: number;
  readonly dim?: number;
  readonly colours?: Readonly<Record<string, Colour>>;
  readonly title?: string;
  readonly sound?: string;
  readonly bare?: boolean;
}): Block<CodeMoves> => {
  const wide = columns * size * ADVANCE + EDGE * 2;
  const top = EDGE + (title ? size * TITLE : 0);
  const tall = lines * size * LINE + top + EDGE;
  return {
    what: 'code',
    size: [wide, tall, PANEL_DEEP],
    colour: 'editor',
    soft: 0.015,
    sound,
    needs: [],
    moves: makeMoves(lines, columns, dim),
    build: (workshop, { textAt, bands }) => {
      const object = new THREE.Group();
      if (!bare)
        object.add(workshop.solid(panel(wide, tall), { colour: 'editor' }));
      const front = PANEL_DEEP / 2 + 0.004;
      const across = (column: number) =>
        EDGE - wide / 2 + column * size * ADVANCE;
      const down = (row: number) => tall - top - (row + 0.5) * size * LINE;
      if (title) {
        const { group, show } = makeWord(workshop, title, size * 0.86, {
          ink: 'codeQuiet',
        });
        show(1);
        group.position.set(
          across(0) + (title.length * size * 0.86 * ADVANCE) / 2,
          tall - EDGE - size * 0.5,
          front,
        );
        object.add(group);
      }
      const plain = bands().filter(
        ({ words }) => !bare && !words.every((text) => colours[text]),
      );
      const marked = plain.map(({ row, from, to, seen }) => {
        const long = (to - from) * size * ADVANCE + size * 0.6;
        const back = makePill(workshop, long, size, 'blue');
        back.position.set(across((from + to) / 2), down(row), front);
        object.add(back);
        return { back, seen };
      });
      const words = textAt(0).map(({ text, colour }) =>
        makeWord(workshop, text, size, {
          ink: colour,
          ...(colours[text] && { chip: colours[text] }),
        }),
      );
      for (const { group } of words) object.add(group);
      return {
        object,
        frame: (t) => {
          for (const { back, seen } of marked) {
            const now = seen(t);
            back.visible = now > 0.002;
            workshop.fade(back, now * BAND);
          }
          textAt(t).forEach(({ text, row, column, seen }, i) => {
            const word = words[i];
            word?.show(seen);
            word?.group.position.set(
              across(column + text.length / 2),
              down(row),
              front,
            );
          });
        },
      };
    },
  };
};
