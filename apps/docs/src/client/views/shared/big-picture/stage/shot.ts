import { everyTopic, pathTo, type Placed, type Sight } from '../story/index.ts';
import type { Spot } from './spots.ts';

export interface Look {
  readonly seen: number;
  readonly room: number;
  readonly unfolded: number;
  readonly count: number;
}

export interface Shot {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly looks: ReadonlyMap<Placed, Look>;
}

export interface Size {
  readonly width: number;
  readonly height: number;
}

export type Spots = ReadonlyMap<Placed, Spot>;

const GONE: Look = { seen: 0, room: 0, unfolded: 0, count: 0 };
const FAINT = 0.2;
const FAINTEST = 0.1;

const inSight = ({ at, around, kind }: Sight): readonly Placed[] => {
  if (kind === 'whole') return everyTopic(at).filter((one) => !one.isDeeper);
  return [at, ...around];
};

const lookAt = (one: Placed, sight: Sight): Look => {
  const { at, around, kind } = sight;
  const path = pathTo(at);
  const isOnPath = path.includes(one);
  const isBeside = one.above !== undefined && one.above === at.above;
  const hasTopics = one.topics.length + one.deeper.length > 0;
  const count = (isCounted: boolean) => (hasTopics && isCounted ? 1 : 0);
  if (kind === 'whole')
    return one.isDeeper
      ? GONE
      : { seen: 1, room: 0, unfolded: 1, count: count(!one.topics.length) };
  if (one === at)
    return {
      seen: 1,
      room: kind === 'inside' ? 1 : 0,
      unfolded: 1,
      count: count(kind === 'inside'),
    };
  if (around.includes(one))
    return { seen: 1, room: 0, unfolded: 1, count: count(true) };
  if (
    kind !== 'alone' &&
    (isOnPath || (isBeside && one.isDeeper === at.isDeeper))
  )
    return {
      seen: kind === 'inside' ? 0 : one.above ? FAINT : FAINTEST,
      room: 0,
      unfolded: 1,
      count: count(!isOnPath),
    };
  return GONE;
};

const MARGINS = {
  inside: { across: 84, tall: 28, height: 96, most: 9 },
  alone: { across: 130, tall: 28, height: 60, most: 2.1 },
  around: { across: 130, tall: 28, height: 104, most: 1.7 },
  whole: { across: 200, tall: 28, height: 60, most: 1.7 },
} as const;
const MOST_TALL = 1.35;

export const shotOn = (
  sight: Sight,
  spots: Spots,
  size: Size,
  isTall: boolean,
): Shot => {
  const shown = inSight(sight).flatMap((one) => spots.get(one) ?? []);
  const left = Math.min(...shown.map(({ x }) => x));
  const top = Math.min(...shown.map(({ y }) => y));
  const right = Math.max(...shown.map(({ x, width }) => x + width));
  const bottom = Math.max(...shown.map(({ y, height }) => y + height));
  const { kind } = sight;
  const margin = MARGINS[kind];
  const isWide = kind === 'around' || kind === 'whole';
  const scale = Math.min(
    (size.width - (isTall ? margin.tall : margin.across)) / (right - left),
    (size.height - (isTall && isWide ? 84 : margin.height)) / (bottom - top),
    isTall && isWide ? MOST_TALL : margin.most,
  );
  return {
    x: (left + right) / 2,
    y: (top + bottom) / 2,
    width: size.width / scale,
    looks: new Map([...spots.keys()].map((one) => [one, lookAt(one, sight)])),
  };
};

const mix = (from: number, to: number, share: number) =>
  from + (to - from) * share;
const within = (value: number) => Math.min(1, Math.max(0, value));
export const eased = (share: number) => share * share * (3 - 2 * share);

const seenBetween = (from: Look, to: Look, isSolid: boolean, share: number) => {
  const grows = to.unfolded - from.unfolded;
  if (isSolid && grows > 0.1) return within(share * 8);
  if (isSolid && grows < -0.1) return within(share * 8 - 7);
  return eased(within(share * 2 - (to.seen < from.seen ? 0 : 1)));
};

export const between = (from: Shot, to: Shot, share: number): Shot => {
  const width = from.width * (to.width / from.width) ** share;
  const isZoom = Math.abs(Math.log(to.width / from.width)) >= 0.12;
  const way = isZoom ? (width - from.width) / (to.width - from.width) : share;
  const looks = new Map<Placed, Look>();
  for (const [one, goal] of to.looks) {
    const was = from.looks.get(one) ?? GONE;
    const isSolid =
      one.above !== undefined &&
      (to.looks.get(one.above)?.seen ?? 0) > 0.9 &&
      (from.looks.get(one.above)?.seen ?? 0) > 0.9;
    looks.set(one, {
      seen: mix(was.seen, goal.seen, seenBetween(was, goal, isSolid, share)),
      room: mix(was.room, goal.room, share),
      unfolded: mix(was.unfolded, goal.unfolded, share),
      count: mix(was.count, goal.count, share),
    });
  }
  return {
    x: mix(from.x, to.x, way),
    y: mix(from.y, to.y, way),
    width,
    looks,
  };
};
