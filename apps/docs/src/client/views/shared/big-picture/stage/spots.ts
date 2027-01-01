import type { Placed } from '../story/index.ts';

export interface Spot {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

interface Lane {
  readonly of: Placed;
  readonly lane: number;
}

const moved = (lanes: readonly Lane[], by: number): readonly Lane[] =>
  lanes.map((one) => ({ ...one, lane: one.lane + by }));

const roomBetween = (above: readonly Lane[], below: readonly Lane[]) =>
  Math.max(
    ...above.flatMap((a) =>
      below
        .filter((b) => b.of.depth === a.of.depth)
        .map((b) => a.lane - b.lane + 1),
    ),
  );

const lanesUnder = (topic: Placed): readonly Lane[] => {
  const under = topic.topics.reduce<readonly Lane[]>((above, one) => {
    const next = lanesUnder(one);
    return above.length
      ? [...above, ...moved(next, roomBetween(above, next))]
      : next;
  }, []);
  const ends = under
    .filter(({ of }) => of.above === topic)
    .map(({ lane }) => lane);
  const middle = ends.length ? (Math.min(...ends) + Math.max(...ends)) / 2 : 0;
  return [{ of: topic, lane: middle }, ...under];
};

const withDeeper = (lanes: readonly Lane[]): readonly Lane[] =>
  lanes.flatMap((one) => [
    one,
    ...one.of.deeper.map((of, i, all) => ({
      of,
      lane: one.lane + i - (all.length - 1) / 2,
    })),
  ]);

const ACROSS = { deep: 226, lane: 104, width: 150, height: 84 };
const DOWN = { deep: 136, lane: 134, width: 120, height: 90 };

export const spotsFor = (
  root: Placed,
  isTall: boolean,
): ReadonlyMap<Placed, Spot> =>
  new Map(
    withDeeper(lanesUnder(root)).map(({ of, lane }) => {
      const { deep, lane: apart, width, height } = isTall ? DOWN : ACROSS;
      const along = of.depth * deep;
      const spot = isTall
        ? { x: lane * apart - width / 2, y: along }
        : { x: along, y: lane * apart - height / 2 };
      return [of, { ...spot, width, height }];
    }),
  );

export const wire = (from: Spot, to: Spot, isTall: boolean): string => {
  if (isTall) {
    const x = from.x + from.width / 2;
    const y = from.y + from.height;
    const toX = to.x + to.width / 2;
    const middle = (y + to.y) / 2;
    return `M${x} ${y}C${x} ${middle} ${toX} ${middle} ${toX} ${to.y}`;
  }
  const x = from.x + from.width;
  const y = from.y + from.height / 2;
  const toY = to.y + to.height / 2;
  const middle = (x + to.x) / 2;
  return `M${x} ${y}C${middle} ${y} ${middle} ${toY} ${to.x} ${toY}`;
};
