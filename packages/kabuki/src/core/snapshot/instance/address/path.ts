import type { AnyActor } from '../../../actor/index.ts';

declare const actor: unique symbol;

export type Address<A = AnyActor> = string & { readonly [actor]: A };

export interface Segment {
  /** The State the Child is written in; none for a Child written at the top. */
  readonly state?: string;
  readonly slot: string;
  /** Its key, decoded; none for a Child not held under a key. */
  readonly key?: string;
  /** How many times its parent had Invoked this slot and key, this one included. */
  readonly n: number;
}

export interface Parsed {
  readonly root: string;
  readonly path: ReadonlyArray<Segment>;
}

const SEGMENT =
  /^(?:([^/:[\]#]+):)?([^/:[\]#]+)(?:\[([^/[\]]*)\])?#([1-9]\d*)$/;

export const childAddress = (
  parent: string,
  state: string | undefined,
  slot: string,
  key: string | undefined,
  n: number,
): Address =>
  `${parent}/${state === undefined ? '' : `${state}:`}${slot}${key === undefined ? '' : `[${encodeURIComponent(key)}]`}#${n}` as Address;

export const counterOf = (slot: string, key: string | undefined): string =>
  key === undefined ? slot : `${slot}[${encodeURIComponent(key)}]`;

export const segmentOf = (text: string): Segment | undefined => {
  const found = SEGMENT.exec(text);
  if (!found) return undefined;
  const [, state, slot, key, n] = found;
  let decoded: string | undefined;
  try {
    decoded = key === undefined ? undefined : decodeURIComponent(key);
  } catch {
    return undefined;
  }
  return {
    ...(state === undefined ? {} : { state }),
    slot: slot!,
    ...(decoded === undefined ? {} : { key: decoded }),
    n: Number(n),
  };
};

export const parse = (address: string): Parsed | undefined => {
  const parts = address.split('/');
  const path: Array<Segment> = [];
  let end = parts.length;
  for (; end > 1; end--) {
    const segment = segmentOf(parts[end - 1]!);
    if (!segment) break;
    path.unshift(segment);
  }
  const root = parts.slice(0, end).join('/');
  return root === '' ? undefined : { root, path };
};

export const within = (ancestor: string, address: string): boolean =>
  address.startsWith(ancestor) &&
  (address.length === ancestor.length || address[ancestor.length] === '/');

export const segmentToward = (
  parent: string,
  address: string,
): Segment | undefined => {
  if (!address.startsWith(`${parent}/`)) return undefined;
  const rest = address.slice(parent.length + 1);
  const end = rest.indexOf('/');
  return segmentOf(end < 0 ? rest : rest.slice(0, end));
};

export const keyOf = (address: string): string | undefined =>
  segmentOf(address.slice(address.lastIndexOf('/') + 1))?.key;
