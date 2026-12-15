import type { Neighbour, Picture, Towards } from '../../logic/shared/index.js';

export const nodeHeight = 44;
const tallGap = 10;
const sideGap = 8;
const gutter = 32;
const edge = 12;
const heading = 28;
const reach = 48;
const widest = 260;

const fewest = { stacked: 6, beside: 8 } as const;

export interface Spot {
  readonly x: number;
  readonly y: number;
}

interface Placed extends Spot {
  readonly id: string;
  readonly towards: Towards;
  readonly line: string;
  readonly port: Spot;
}

export interface PlacedNeighbour extends Placed {
  readonly neighbour: Neighbour;
}

export interface PlacedMore extends Placed {
  readonly more: number;
}

export interface Drawn {
  readonly width: number;
  readonly height: number;
  readonly nodeWidth: number;
  readonly centre: Spot;
  readonly nodes: ReadonlyArray<PlacedNeighbour>;
  readonly mores: ReadonlyArray<PlacedMore>;
  readonly headings: Readonly<Record<Towards, Spot>>;
  readonly ports: Readonly<Record<Towards, Spot>>;
}

const curve = (from: Spot, to: Spot) => {
  const middle = (from.x + to.x) / 2;
  return `M${from.x} ${from.y}C${middle} ${from.y} ${middle} ${to.y} ${to.x} ${to.y}`;
};

const shownOf = (
  all: ReadonlyArray<Neighbour>,
  most: number,
  widened: boolean,
) => {
  if (widened || all.length <= most) return { shown: all, more: 0 };
  const shown = all.slice(0, most - 1);
  return { shown, more: all.length - shown.length };
};

interface Side {
  readonly towards: Towards;
  readonly shown: ReadonlyArray<Neighbour>;
  readonly more: number;
  readonly slots: number;
}

const sidesOf = (
  picture: Picture,
  widened: Towards | null,
  most: number,
): Readonly<Record<Towards, Side>> => {
  const side = (towards: Towards): Side => {
    const { shown, more } = shownOf(
      picture[towards],
      most,
      widened === towards,
    );
    return {
      towards,
      shown,
      more,
      slots: shown.length + (more === 0 ? 0 : 1),
    };
  };
  return { uses: side('uses'), usedBy: side('usedBy') };
};

const placeSide = (
  { towards, shown, more }: Side,
  spotAt: (index: number) => Spot,
  lineFrom: (spot: Spot) => Pick<Placed, 'line' | 'port'>,
) => {
  const placed = (index: number, id: string): Placed => {
    const spot = spotAt(index);
    return { ...spot, id, towards, ...lineFrom(spot) };
  };
  return {
    nodes: shown.map((neighbour, index) => ({
      ...placed(index, neighbour.path),
      neighbour,
    })),
    mores:
      more === 0 ? [] : [{ ...placed(shown.length, `more ${towards}`), more }],
  };
};

function stacked(
  picture: Picture,
  widened: Towards | null,
  width: number,
  room: number,
): Drawn {
  const { uses, usedBy } = sidesOf(picture, widened, fewest.stacked);
  const nodeWidth = Math.min(widest, (width - edge * 2 - gutter) / 2);
  const middle = width / 2;
  const step = nodeHeight + tallGap;
  const rowsOf = (slots: number) => Math.max(1, Math.ceil(slots / 2));
  const above = rowsOf(usedBy.slots) * step - tallGap;
  const below = rowsOf(uses.slots) * step - tallGap;
  const needed =
    edge * 2 + heading * 2 + above + reach * 2 + nodeHeight + below;
  const start = Math.max(0, (room - needed) / 2) + edge + heading;
  const centre = { x: middle - nodeWidth / 2, y: start + above + reach };
  const second = centre.y + nodeHeight + reach;
  const spotIn =
    (top: number, slots: number) =>
    (index: number): Spot => ({
      x:
        slots === 1
          ? middle - nodeWidth / 2
          : index % 2 === 0
            ? middle - gutter / 2 - nodeWidth
            : middle + gutter / 2,
      y: top + Math.floor(index / 2) * step,
    });
  const trunk = (slots: number, up: boolean) => (spot: Spot) => {
    const port = {
      x: middle,
      y: up ? centre.y : centre.y + nodeHeight,
    };
    if (slots === 1) {
      const own = { x: middle, y: up ? spot.y + nodeHeight : spot.y };
      return { port: own, line: `M${own.x} ${own.y}V${port.y}` };
    }
    const left = spot.x < middle;
    const side = left ? spot.x + nodeWidth : spot.x;
    const at = spot.y + nodeHeight / 2;
    const bend = gutter / 2;
    return {
      port: { x: side, y: at },
      line: `M${side} ${at}Q${middle} ${at} ${middle} ${at + (up ? bend : -bend)}V${port.y}`,
    };
  };
  const top = placeSide(
    usedBy,
    spotIn(start, usedBy.slots),
    trunk(usedBy.slots, true),
  );
  const bottom = placeSide(
    uses,
    spotIn(second, uses.slots),
    trunk(uses.slots, false),
  );
  return {
    width,
    height: Math.max(room, second + below + heading + edge),
    nodeWidth,
    centre,
    nodes: [...top.nodes, ...bottom.nodes],
    mores: [...top.mores, ...bottom.mores],
    headings: {
      usedBy: {
        x: middle,
        y: usedBy.slots === 0 ? start + above - heading : start - heading,
      },
      uses: {
        x: middle,
        y: uses.slots === 0 ? second : second + below + 8,
      },
    },
    ports: {
      usedBy: { x: middle, y: centre.y },
      uses: { x: middle, y: centre.y + nodeHeight },
    },
  };
}

function beside(
  picture: Picture,
  widened: Towards | null,
  width: number,
  room: number,
): Drawn {
  const { uses, usedBy } = sidesOf(picture, widened, fewest.beside);
  const nodeWidth = Math.min(widest, (width - edge * 4) / 4);
  const step = nodeHeight + sideGap;
  const heightOf = (slots: number) => Math.max(1, slots) * step - sideGap;
  const tallest = Math.max(heightOf(uses.slots), heightOf(usedBy.slots));
  const height = Math.max(room, tallest + heading * 2 + edge * 2);
  const middle = height / 2;
  const span = Math.min(width, nodeWidth * 3 + 320);
  const left = (width - span) / 2 + edge;
  const right = width - left - nodeWidth;
  const centre = { x: (width - nodeWidth) / 2, y: middle - nodeHeight / 2 };
  const spotIn =
    (x: number, slots: number) =>
    (index: number): Spot => ({
      x,
      y: middle - heightOf(slots) / 2 + index * step,
    });
  const ports = {
    usedBy: { x: centre.x, y: middle },
    uses: { x: centre.x + nodeWidth, y: middle },
  };
  const before = placeSide(usedBy, spotIn(left, usedBy.slots), ({ x, y }) => {
    const port = { x: x + nodeWidth, y: y + nodeHeight / 2 };
    return { port, line: curve(port, ports.usedBy) };
  });
  const after = placeSide(uses, spotIn(right, uses.slots), ({ x, y }) => {
    const port = { x, y: y + nodeHeight / 2 };
    return { port, line: curve(ports.uses, port) };
  });
  const headingOver = (x: number, slots: number) => ({
    x: x + nodeWidth / 2,
    y: slots === 0 ? middle - 10 : middle - heightOf(slots) / 2 - heading,
  });
  return {
    width,
    height,
    nodeWidth,
    centre,
    nodes: [...before.nodes, ...after.nodes],
    mores: [...before.mores, ...after.mores],
    headings: {
      usedBy: headingOver(left, usedBy.slots),
      uses: headingOver(right, uses.slots),
    },
    ports,
  };
}

const roomBeside = 720;

export const drawnOf = (
  picture: Picture,
  widened: Towards | null,
  { width, height }: { readonly width: number; readonly height: number },
): Drawn =>
  (width < roomBeside ? stacked : beside)(picture, widened, width, height);
