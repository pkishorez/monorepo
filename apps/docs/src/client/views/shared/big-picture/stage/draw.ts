import type { Placed } from '../story/index.ts';
import { eased, type Shot, type Size, type Spots } from './shot.ts';
import { type Spot, wire } from './spots.ts';

export interface Walk {
  readonly word: HTMLElement;
  readonly x: number;
  readonly y: number;
}

export interface Block {
  readonly box: HTMLElement;
  readonly room: HTMLElement;
  readonly picture: HTMLElement;
  readonly label: HTMLElement;
  readonly count: HTMLElement | null;
  readonly wire: SVGPathElement | null;
  readonly walks: readonly Walk[];
}

const mix = (from: number, to: number, share: number) =>
  from + (to - from) * share;
const within = (value: number) => Math.min(1, Math.max(0, value));
const ramp = (value: number, from: number, to: number) =>
  eased(within((value - from) / (to - from)));

const centredOn = (spot: Spot, like: Spot): Spot => ({
  ...like,
  x: spot.x + (spot.width - like.width) / 2,
  y: spot.y + (spot.height - like.height) / 2,
});

const shrunk = ({ x, y, width, height }: Spot, by: number): Spot => ({
  x: x + (width * (1 - by)) / 2,
  y: y + (height * (1 - by)) / 2,
  width: width * by,
  height: height * by,
});

const drawLabel = (
  { label, count, walks }: Block,
  {
    room,
    unfolded,
    count: counted,
  }: { room: number; unfolded: number; count: number },
  height: number,
) => {
  label.style.color = `color-mix(in srgb, var(--foreground) ${ramp(room, 0.3, 0.5) * 100}%, var(--ink))`;
  label.style.opacity = `${ramp(unfolded, 0.6, 0.95)}`;
  const beside = 1 - ramp(room, 0.34, 0.66);
  const across = ramp(room, 0.08, 0.48);
  for (const { word, x, y } of walks)
    word.style.transform = `translate(-50%, -50%) translate(${x * across}px, ${y * beside}px)`;
  const rest = count ? (1 - counted) * 8 : 0;
  const raised = -height * 0.37 + (count ? 5 : 0) + 5.8 * (1 - room);
  label.style.transform = `translateY(${mix(rest, raised, ramp(room, 0, 0.66))}px) scale(${mix(1, 0.42, room)})`;
  if (count) count.style.opacity = `${within(1 - room * 3) * counted}`;
};

export const draw = (
  world: HTMLElement,
  blocks: ReadonlyMap<Placed, Block>,
  spots: Spots,
  shot: Shot,
  size: Size,
  isTall: boolean,
) => {
  const scale = size.width / shot.width;
  world.style.transform = `translate(${size.width / 2 - shot.x * scale}px, ${size.height / 2 - shot.y * scale}px) scale(${scale})`;
  const places = new Map<Placed, Spot>();
  const shapes = new Map<Placed, Spot>();
  for (const [one, block] of blocks) {
    const spot = spots.get(one);
    const look = shot.looks.get(one);
    if (!spot || !look) continue;
    const above = one.above && places.get(one.above);
    const folded = above ? centredOn(above, spot) : spot;
    const size = Math.max(0.02, look.unfolded);
    const place = {
      ...spot,
      x: mix(folded.x, spot.x, look.unfolded),
      y: mix(folded.y, spot.y, look.unfolded),
    };
    const shape = shrunk(place, size);
    places.set(one, place);
    shapes.set(one, shape);
    block.box.style.transform = `translate(${place.x}px, ${place.y}px) scale(${size})`;
    block.box.style.opacity = `${look.seen}`;
    block.box.style.visibility = look.seen < 0.01 ? 'hidden' : 'visible';
    block.room.style.opacity = `${within(look.room * 1.6 - 0.3)}`;
    block.picture.style.opacity = `${ramp(look.room, 0.58, 1)}`;
    drawLabel(block, look, spot.height);
    const from = one.above && shapes.get(one.above);
    if (!block.wire || !from || !one.above) continue;
    const seenAbove = shot.looks.get(one.above)?.seen ?? 0;
    block.wire.setAttribute('d', wire(from, shape, isTall));
    block.wire.style.opacity = `${Math.min(look.seen, seenAbove) * within(look.unfolded * 2 - 1)}`;
  }
};
