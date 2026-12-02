export const STEP = 1024;

export const CLOSEST = 1 / 1024;

export interface Ranked {
  readonly id: string;
  readonly rank: number;
}

export const rankAfter = (last: number | null): number =>
  last === null ? STEP : last + STEP;

export const rankBetween = (
  above: number | null,
  below: number | null,
): number | null => {
  if (below === null) return rankAfter(above);
  if (above === null) return below - STEP;
  const middle = (above + below) / 2;
  return middle - above < CLOSEST || below - middle < CLOSEST ? null : middle;
};

export const renumbered = (ids: ReadonlyArray<string>): ReadonlyArray<Ranked> =>
  ids.map((id, index) => ({ id, rank: (index + 1) * STEP }));

export const placeIn = (
  column: ReadonlyArray<Ranked>,
  id: string,
  before: string | null,
): ReadonlyArray<Ranked> => {
  const others = column.filter((card) => card.id !== id);
  const now = column.findIndex((card) => card.id === id);
  const named =
    before === id
      ? now
      : before === null
        ? -1
        : others.findIndex((card) => card.id === before);
  const at = named === -1 ? others.length : named;
  if (now === at) return [];
  const rank = rankBetween(
    others[at - 1]?.rank ?? null,
    others[at]?.rank ?? null,
  );
  if (rank !== null) return [{ id, rank }];
  const order = others.map((card) => card.id);
  order.splice(at, 0, id);
  const was = new Map(column.map((card) => [card.id, card.rank]));
  return renumbered(order).filter(
    (card) => card.id === id || was.get(card.id) !== card.rank,
  );
};
