export const stand = (
  into: { [index: number]: number },
  i: number,
  [x, y, z]: readonly [number, number, number],
  [wide, tall, deep]: readonly [number, number, number],
  turn: number,
  lean = 0,
) => {
  const k = i * 16;
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const [up, off] = lean ? [Math.cos(lean), Math.sin(lean)] : [1, 0];
  into[k] = cos * up * wide;
  into[k + 1] = off * wide;
  into[k + 2] = -sin * up * wide;
  into[k + 4] = -cos * off * tall;
  into[k + 5] = up * tall;
  into[k + 6] = sin * off * tall;
  into[k + 8] = sin * deep;
  into[k + 9] = 0;
  into[k + 10] = cos * deep;
  into[k + 12] = x;
  into[k + 13] = y;
  into[k + 14] = z;
  into[k + 15] = 1;
};
