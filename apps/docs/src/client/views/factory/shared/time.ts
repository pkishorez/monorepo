export const clamp = (x: number) => Math.min(1, Math.max(0, x));
export const mix = (a: number, b: number, u: number) => a + (b - a) * u;
export const span = (t: number, from: number, to: number) =>
  clamp((t - from) / (to - from));
export const arc = (u: number) => 4 * u * (1 - u);
export const ease = (t: number, from: number, to: number) => {
  const u = span(t, from, to);
  return u * u * u * (u * (6 * u - 15) + 10);
};
export const pop = (t: number, from: number, to: number, past = 1.4) => {
  const u = span(t, from, to) - 1;
  return 1 + (past + 1) * u ** 3 + past * u ** 2;
};
