import type { Placed } from '../story/index.ts';
import type { Frame } from './frame.ts';
import {
  type Box,
  FRAME,
  type Measures,
  mix,
  mixBoxes,
  NAME,
  type Size,
  wire,
} from './layout.ts';

export interface Word {
  readonly element: HTMLElement;
  readonly width: number;
}

export interface Block {
  readonly box: HTMLElement;
  readonly tray: HTMLElement;
  readonly film: HTMLElement;
  readonly wire: SVGPathElement | null;
  readonly words: readonly Word[];
}

interface Scene {
  readonly world: HTMLElement;
  readonly blocks: ReadonlyMap<Placed, Block>;
  readonly stage: Size;
  readonly measures: Measures;
}

export const NAME_SIZE = 22;
const SPACE = NAME_SIZE * 0.25;
const ROOM_BESIDE_NAME = 12;
const CHIP = { height: 30, words: 13, sides: 20, gap: 8 };
const LIFTED = { side: 14, top: 46, name: 44, edge: 10 };

const ramp = (value: number, from: number, to: number) => {
  const share = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return share * share * (3 - 2 * share);
};

const widthFor = (words: readonly Word[]) =>
  words.reduce((sum, { width }) => sum + width, SPACE * (words.length - 1));

const inLines = (
  words: readonly Word[],
  most: number,
): readonly (readonly Word[])[] => {
  const [first, ...rest] = words;
  return first && rest.length > 0 && widthFor(words) > most
    ? [[first], rest]
    : [words];
};

const drawName = (
  words: readonly Word[],
  box: Box,
  small: Size,
  share: number,
  size: {
    readonly small: number;
    readonly open: number;
    readonly left: number;
    readonly middle: number;
  },
) => {
  const away = ramp(share, 0, 0.45);
  const from = size.small / NAME_SIZE;
  const to = size.open / NAME_SIZE;
  const scale = mix(from, to, away);
  const lines = inLines(words, (small.width - ROOM_BESIDE_NAME) / from);
  let openX = size.left;
  lines.forEach((line, row) => {
    let x = box.width / 2 - (widthFor(line) * from) / 2;
    const y =
      box.height / 2 + (row - (lines.length - 1) / 2) * size.small * 1.15;
    for (const { element, width } of line) {
      element.style.transform = `translate(${mix(x, openX, away)}px, ${mix(y, size.middle, away)}px) scale(${scale}) translateY(-50%)`;
      x += (width + SPACE) * from;
      openX += (width + SPACE) * to;
    }
  });
};

const place = ({ style }: HTMLElement, { x, y, width, height }: Box) => {
  style.transform = `translate(${x}px, ${y}px)`;
  style.width = `${width}px`;
  style.height = `${height}px`;
};

const drawFilm = (
  { tray, film }: Block,
  box: Box,
  share: number,
  measures: Measures,
  room: {
    readonly side: number;
    readonly top: number;
    readonly bottom: number;
  },
) => {
  const scale = (box.width - room.side * 2) / measures.film.width;
  const height = Math.max(0, box.height - room.top - room.bottom) / scale;
  tray.style.opacity = `${ramp(share, 0.42, 0.75)}`;
  film.style.opacity = `${ramp(share, 0.55, 0.9)}`;
  film.style.visibility = share > 0.5 ? 'visible' : 'hidden';
  film.style.width = `${measures.film.width}px`;
  film.style.height = `${Math.min(height, measures.film.height)}px`;
  film.style.transform = `translate(${room.side}px, ${room.top}px) scale(${scale})`;
};

const drawNested = (
  { blocks, measures }: Scene,
  above: Placed,
  box: Box,
  { grown }: Frame,
) => {
  const shown = ramp(grown.get(above) ?? 0, 0.7, 1);
  const lifted = {
    x: box.x + LIFTED.side,
    y: box.y + LIFTED.top,
    width: box.width - LIFTED.side * 2,
    height: box.height - LIFTED.top - LIFTED.side,
  };
  let right = box.x + box.width - FRAME;
  for (const one of above.nested.toReversed()) {
    const block = blocks.get(one);
    if (!block) continue;
    const share = grown.get(one) ?? 0;
    const width = widthFor(block.words) * (CHIP.words / NAME_SIZE) + CHIP.sides;
    const chip = {
      x: right - width,
      y: box.y + (NAME - CHIP.height) / 2,
      width,
      height: CHIP.height,
    };
    right -= width + CHIP.gap;
    const now = mixBoxes(chip, lifted, share);
    place(block.box, now);
    block.box.style.visibility = shown > 0.01 ? 'visible' : 'hidden';
    block.box.style.opacity = `${shown}`;
    block.box.style.zIndex = share > 0 ? '41' : '40';
    block.box.style.borderRadius = `${mix(10, 18, share)}px`;
    block.box.style.boxShadow = `0 ${share * 18}px ${share * 44}px -12px rgb(0 0 0 / ${share * 0.45}), 0 0 0 1px rgb(127 110 100 / ${share * 0.25})`;
    drawName(block.words, now, { ...chip, width: Infinity }, share, {
      small: CHIP.words,
      open: 19,
      left: 18,
      middle: 23,
    });
    drawFilm(block, now, share, measures, {
      side: LIFTED.edge,
      top: LIFTED.name,
      bottom: LIFTED.edge,
    });
  }
};

export const draw = (scene: Scene, frame: Frame) => {
  const { world, blocks, stage, measures } = scene;
  const { boxes, camera } = frame;
  world.style.transform = `translate(${stage.width / 2 - camera.x * camera.scale}px, ${stage.height / 2 - camera.y * camera.scale}px) scale(${camera.scale})`;

  const most = Math.max(0, ...frame.grown.values());
  for (const [one, box] of boxes) {
    const block = blocks.get(one);
    if (!block) continue;
    const grown = frame.grown.get(one) ?? 0;
    const appeared = ramp(frame.seen.get(one) ?? 0, 0.15, 0.6);
    const shown = appeared * (1 - (most - grown) * 0.5);
    place(block.box, box);
    block.box.style.visibility = appeared > 0.01 ? 'visible' : 'hidden';
    block.box.style.opacity = `${shown}`;
    block.box.style.zIndex = `${grown > 0 ? 30 : 20 - one.depth}`;
    block.box.style.borderRadius = `${mix(18, 26, grown)}px`;
    drawName(block.words, box, measures.small, grown, {
      small: measures.isTall ? 15 : 18,
      open: 23,
      left: 22,
      middle: NAME / 2 + 1,
    });
    const lifted = Math.max(
      0,
      ...one.nested.map((each) => frame.grown.get(each) ?? 0),
    );
    drawFilm(block, box, grown, measures, {
      side: FRAME,
      top: NAME,
      bottom: FRAME,
    });
    block.film.style.opacity = `${ramp(grown, 0.55, 0.9) * (1 - lifted * 0.7)}`;
    if (one.nested.length > 0) drawNested(scene, one, box, frame);
    const from = one.above && boxes.get(one.above);
    if (!block.wire || !from) continue;
    block.wire.setAttribute('d', wire(from, box, measures));
    block.wire.style.opacity = `${shown}`;
  }
};
