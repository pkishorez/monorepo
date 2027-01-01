import { middlesIn, type Placed } from '../story/index.ts';

export interface Size {
  readonly width: number;
  readonly height: number;
}

export interface Box extends Size {
  readonly x: number;
  readonly y: number;
}

export interface Measures {
  readonly isTall: boolean;
  readonly small: Size;
  readonly gap: number;
  readonly down: number;
  readonly film: Size;
}

export const FRAME = 12;
export const NAME = 54;
const FILM = { width: 400, height: 320 };
const MOST = 2;

export const mix = (from: number, to: number, share: number) =>
  from + (to - from) * share;

export const mixBoxes = (from: Box, to: Box, share: number): Box => ({
  x: mix(from.x, to.x, share),
  y: mix(from.y, to.y, share),
  width: mix(from.width, to.width, share),
  height: mix(from.height, to.height, share),
});

export const measuresFor = (stage: Size): Measures => {
  const isTall = stage.width < 560;
  const scale = Math.min(
    (stage.width - (isTall ? 8 : 80) - FRAME * 2) / FILM.width,
    (stage.height - 40 - NAME - FRAME) / FILM.height,
    MOST,
  );
  return {
    isTall,
    small: isTall
      ? { width: (stage.width - 44) / 3, height: 56 }
      : { width: 172, height: 60 },
    gap: isTall ? 10 : 24,
    down: isTall ? 40 : 52,
    film: { width: FILM.width * scale, height: FILM.height * scale },
  };
};

const openSize = ({ film }: Measures): Size => ({
  width: film.width + FRAME * 2,
  height: NAME + film.height + FRAME,
});

export const layOut = (
  root: Placed,
  measures: Measures,
  isOpen: (one: Placed) => boolean,
  isSeen: (one: Placed) => boolean,
): ReadonlyMap<Placed, Box> => {
  const { small, gap, down } = measures;
  const sizeFor = (one: Placed) => (isOpen(one) ? openSize(measures) : small);
  const middles = middlesIn(root, {
    width: (one) => sizeFor(one).width,
    below: (one) => one.topics.filter(isSeen),
    gap,
  });
  const boxes = new Map<Placed, Box>();
  const hide = (behind: Box) => (one: Placed) => {
    const box = {
      ...small,
      x: behind.x + (behind.width - small.width) / 2,
      y: behind.y + behind.height - small.height,
    };
    boxes.set(one, box);
    one.topics.forEach(hide(box));
  };
  let row: readonly Placed[] = [root];
  let y = 0;
  while (row.length > 0) {
    for (const one of row) {
      const size = sizeFor(one);
      const box = { ...size, x: (middles.get(one) ?? 0) - size.width / 2, y };
      boxes.set(one, box);
      one.topics.filter((each) => !isSeen(each)).forEach(hide(box));
    }
    y += Math.max(...row.map((one) => sizeFor(one).height)) + down;
    row = row.flatMap((one) => one.topics.filter(isSeen));
  }
  return boxes;
};

export const around = (boxes: readonly Box[]): Box => {
  const x = Math.min(...boxes.map((one) => one.x));
  const y = Math.min(...boxes.map((one) => one.y));
  return {
    x,
    y,
    width: Math.max(...boxes.map((one) => one.x + one.width)) - x,
    height: Math.max(...boxes.map((one) => one.y + one.height)) - y,
  };
};

export const wire = (from: Box, to: Box, { down }: Measures): string => {
  const x = from.x + from.width / 2;
  const y = from.y + from.height;
  const toX = to.x + to.width / 2;
  const turn = Math.max(y, to.y - down);
  const bend = (turn + to.y) / 2;
  return `M${x} ${y}V${turn}C${x} ${bend} ${toX} ${bend} ${toX} ${to.y}`;
};
