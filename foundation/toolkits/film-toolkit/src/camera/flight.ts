import { clamp } from '../time/index.ts';
import type { Shot, Stop } from './camera.ts';

const curve = (
  times: readonly number[],
  values: readonly number[],
  t: number,
) => {
  const last = times.length - 1;
  const steep = (i: number) =>
    (values[i + 1]! - values[i]!) / (times[i + 1]! - times[i]!);
  const slope = (i: number) => {
    if (i <= 0 || i >= last) return 0;
    const [before, after] = [steep(i - 1), steep(i)];
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  };
  const next = times.findIndex((time) => time > t);
  if (next === 0) return values[0]!;
  if (next < 0) return values[last]!;
  const i = next - 1;
  const long = times[next]! - times[i]!;
  const u = clamp((t - times[i]!) / long);
  const [u2, u3] = [u * u, u * u * u];
  return (
    values[i]! * (2 * u3 - 3 * u2 + 1) +
    slope(i) * long * (u3 - 2 * u2 + u) +
    values[next]! * (3 * u2 - 2 * u3) +
    slope(next) * long * (u3 - u2)
  );
};

export const flight = (stops: readonly Stop[], from: Shot) => {
  const keys = [
    'x',
    'y',
    'z',
    'turn',
    'tilt',
    'wide',
    'lens',
    'blur',
    'focus',
  ] as const;
  const paths = keys.map((key) => {
    const known = stops.filter((stop) => stop[key] !== undefined);
    const near = key === 'wide' || key === 'lens';
    const times = known.map(({ at }) => at);
    const values = known.map((stop) =>
      near ? Math.log(stop[key]!) : stop[key]!,
    );
    return (t: number) => {
      if (!known.length) return from[key];
      const value = curve(times, values, t);
      return near ? Math.exp(value) : value;
    };
  });
  return (t: number) =>
    Object.fromEntries(keys.map((key, i) => [key, paths[i]!(t)])) as Record<
      (typeof keys)[number],
      number
    >;
};
