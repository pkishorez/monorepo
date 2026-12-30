import * as THREE from 'three';
import type { Theme } from './theme.ts';

const mixed = <Value>(from: Value, to: Value, u: number): Value => {
  if (typeof from === 'number' && typeof to === 'number')
    return (from + (to - from) * u) as Value;
  if (typeof from === 'string' && typeof to === 'string')
    return (
      from.startsWith('#') && to.startsWith('#')
        ? `#${new THREE.Color(from).lerp(new THREE.Color(to), u).getHexString()}`
        : from
    ) as Value;
  if (Array.isArray(from) && Array.isArray(to))
    return from.map((one, i) => mixed(one, to[i], u)) as Value;
  if (from && to && typeof from === 'object')
    return Object.fromEntries(
      Object.entries(from).map(([key, one]) => [
        key,
        mixed(one, (to as Record<string, unknown>)[key], u),
      ]),
    ) as Value;
  return from;
};

export const between = (from: Theme, to: Theme, u: number): Theme =>
  mixed(from, to, Math.min(1, Math.max(0, u)));
