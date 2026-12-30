export const clamp = (x: number, low = 0, high = 1) =>
  Math.min(high, Math.max(low, x));

export const mix = (a: number, b: number, u: number) => a + (b - a) * u;

export const smooth = (x: number) => {
  const u = clamp(x);
  return u * u * u * (u * (6 * u - 15) + 10);
};

export const settle = (x: number) => 1 - (1 - clamp(x)) ** 4;
