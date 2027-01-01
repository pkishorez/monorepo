import type { Placed } from '../story/index.ts';
import {
  around,
  type Box,
  FRAME,
  layOut,
  LIFTED,
  type Measures,
  mix,
  NAME,
  NESTED_ROW,
  type Rows,
  type Size,
  wire,
} from './layout.ts';
import type { Pose } from './pose.ts';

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
  readonly rows: Rows;
  readonly stage: Size;
  readonly measures: Measures;
}

export const NAME_SIZE = 22;
const SPACE = NAME_SIZE * 0.25;
const ROOM_BESIDE_NAME = 12;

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
  pose: Pose,
) => {
  const shown = ramp(pose.grown.get(above) ?? 0, 0.7, 1);
  const small = above.nested.map((one) => ({
    one,
    width: widthFor(blocks.get(one)?.words ?? []) * (14 / NAME_SIZE) + 28,
    height: 34,
  }));
  const all = small.reduce(
    (sum, one) => sum + one.width,
    10 * (small.length - 1),
  );
  let x = box.x + (box.width - all) / 2;
  for (const { one, width, height } of small) {
    const block = blocks.get(one);
    if (!block) continue;
    const share = pose.grown.get(one) ?? 0;
    const chip = {
      x,
      y: box.y + box.height - FRAME - NESTED_ROW + 3,
      width,
      height,
    };
    const lifted = {
      x: box.x + LIFTED.side,
      y: box.y + LIFTED.top,
      width: box.width - LIFTED.side * 2,
      height: box.height - LIFTED.top - LIFTED.side,
    };
    const now = {
      x: mix(chip.x, lifted.x, share),
      y: mix(chip.y, lifted.y, share),
      width: mix(chip.width, lifted.width, share),
      height: mix(chip.height, lifted.height, share),
    };
    x += width + 10;
    place(block.box, now);
    block.box.style.visibility = shown > 0.01 ? 'visible' : 'hidden';
    block.box.style.opacity = `${shown}`;
    block.box.style.zIndex = share > 0 ? '41' : '40';
    block.box.style.borderRadius = `${mix(12, 18, share)}px`;
    block.box.style.boxShadow = `0 ${share * 18}px ${share * 44}px -12px rgb(0 0 0 / ${share * 0.45}), 0 0 0 1px rgb(127 110 100 / ${share * 0.25})`;
    drawName(block.words, now, { width: Infinity, height }, share, {
      small: 14,
      open: 19,
      left: 18,
      middle: 24,
    });
    drawFilm(block, now, share, measures, {
      side: LIFTED.edge,
      top: LIFTED.name,
      bottom: LIFTED.edge,
    });
  }
};

const rowWith = (rows: Rows, one: Placed) =>
  rows.findIndex((row) => row.includes(one));

export const draw = (scene: Scene, pose: Pose) => {
  const { world, blocks, rows, stage, measures } = scene;
  const boxes = layOut(rows, pose, measures);
  const boxesFor = (some: readonly Placed[]) =>
    some.flatMap((one) => boxes.get(one) ?? []);

  let middleX = 0;
  let middleY = 0;
  for (const { at, share } of pose.looks) {
    const seen = around(boxesFor(at));
    middleX += (seen.x + seen.width / 2) * share;
    middleY += (seen.y + seen.height / 2) * share;
  }
  const map = around([...boxes.values()]);
  const fit = Math.min(
    1,
    (stage.width - 24) / map.width,
    (stage.height - 40) / map.height,
  );
  const scale = mix(1, fit, pose.whole);
  world.style.transform = `translate(${stage.width / 2 - middleX * scale}px, ${stage.height / 2 - middleY * scale}px) scale(${scale})`;

  const most = Math.max(...rows.flat().map((one) => pose.grown.get(one) ?? 0));
  rows.forEach((row, at) => {
    const small = measures.small(row.length);
    for (const one of row) {
      const block = blocks.get(one);
      const box = boxes.get(one);
      if (!block || !box) continue;
      const grown = pose.grown.get(one) ?? 0;
      const appeared = ramp(pose.seen.get(one) ?? 0, 0.15, 0.6);
      place(block.box, box);
      block.box.style.visibility = appeared > 0.01 ? 'visible' : 'hidden';
      block.box.style.opacity = `${appeared * (1 - (most - grown) * 0.5)}`;
      block.box.style.zIndex = `${grown > 0 ? 30 : 20 - at}`;
      block.box.style.borderRadius = `${mix(18, 26, grown)}px`;
      drawName(block.words, box, small, grown, {
        small: measures.isTall ? 15 : 18,
        open: 23,
        left: 22,
        middle: 30,
      });
      const lifted = Math.max(
        0,
        ...one.nested.map((each) => pose.grown.get(each) ?? 0),
      );
      drawFilm(block, box, grown, measures, {
        side: FRAME,
        top: NAME,
        bottom: FRAME + (one.nested.length > 0 ? NESTED_ROW : 0),
      });
      block.film.style.opacity = `${ramp(grown, 0.55, 0.9) * (1 - lifted * 0.7)}`;
      if (one.nested.length > 0) drawNested(scene, one, box, pose);
      const from = one.above && boxes.get(one.above);
      if (!block.wire || !from || !one.above) continue;
      const passed = rows
        .slice(rowWith(rows, one.above) + 1, at)
        .flatMap(boxesFor);
      block.wire.setAttribute('d', wire(from, box, passed, measures));
      block.wire.style.opacity = `${appeared}`;
    }
  });
};
