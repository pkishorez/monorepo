/** The way a touch first moves: whichever of the four it moved most. */
export type Direction = 'up' | 'down' | 'left' | 'right';

export type Directions = 'all' | ReadonlyArray<Direction>;

export const SLOP = 10;

export const directionOf = (dx: number, dy: number): Direction | undefined => {
  if (dx === 0 && dy === 0) return undefined;
  if (Math.abs(dy) >= Math.abs(dx)) return dy < 0 ? 'up' : 'down';
  return dx < 0 ? 'left' : 'right';
};

export const wants = (
  wanted: Directions | undefined,
  direction: Direction | undefined,
) => {
  return (
    direction !== undefined &&
    (wanted === 'all' || (wanted?.includes(direction) ?? false))
  );
};
