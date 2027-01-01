export interface Edges {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

export type Side = 'top' | 'bottom';

export const edgesOf = (all: ReadonlyArray<Edges>): Edges | null => {
  const drawn = all.filter(
    ({ left, top, right, bottom }) => right > left && bottom > top,
  );
  return drawn.length === 0
    ? null
    : {
        left: Math.min(...drawn.map(({ left }) => left)),
        top: Math.min(...drawn.map(({ top }) => top)),
        right: Math.max(...drawn.map(({ right }) => right)),
        bottom: Math.max(...drawn.map(({ bottom }) => bottom)),
      };
};

const GAP = 24;

export const sideFor = (
  { top, bottom }: Pick<Edges, 'top' | 'bottom'>,
  {
    side,
    height,
    screen,
  }: { readonly side: Side; readonly height: number; readonly screen: number },
): Side => {
  const room = { top, bottom: screen - bottom };
  const other: Side = side === 'top' ? 'bottom' : 'top';
  const fitting = ([side, other] as const).find(
    (one) => room[one] >= height + GAP,
  );
  return fitting ?? (room.top >= room.bottom ? 'top' : 'bottom');
};
