import type { AnyActor } from '../../../actor/index.ts';

declare const actor: unique symbol;

export type Path<A = AnyActor> = string & { readonly [actor]: A };

export interface Segment {
  /** The State the Child is written in; none for a Child written at the top. */
  readonly state?: string;
  readonly slot: string;
  /** Its key, decoded; none for a Child not held under a key. */
  readonly key?: string;
}

export interface Parsed {
  readonly root: string;
  readonly path: ReadonlyArray<Segment>;
}

const SEGMENT = /^(?:([^/:[\]]+):)?([^/:[\]]+)(?:\[([^/[\]]*)\])?$/;

const LONE_SURROGATE =
  /([\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF])/;
const WRITTEN_LONE_SURROGATE = /%u(D[89A-F][0-9A-F]{2})/;

const encodeUnlessLoneSurrogate = (key: string): string | undefined => {
  try {
    return encodeURIComponent(key);
  } catch {
    return undefined;
  }
};

const encodeKey = (key: string): string =>
  encodeUnlessLoneSurrogate(key) ??
  key
    .split(LONE_SURROGATE)
    .map((part, at) =>
      at % 2 === 0
        ? encodeURIComponent(part)
        : `%u${part.charCodeAt(0).toString(16).toUpperCase()}`,
    )
    .join('');

const decodeKey = (text: string): string =>
  text
    .split(WRITTEN_LONE_SURROGATE)
    .map((part, at) =>
      at % 2 === 0
        ? decodeURIComponent(part)
        : String.fromCharCode(Number.parseInt(part, 16)),
    )
    .join('');

export const childPath = (
  parent: string,
  state: string | undefined,
  slot: string,
  key: string | undefined,
): Path =>
  `${parent}/${state === undefined ? '' : `${state}:`}${slot}${key === undefined ? '' : `[${encodeKey(key)}]`}` as Path;

export const segmentOf = (text: string): Segment | undefined => {
  const found = SEGMENT.exec(text);
  if (!found) return undefined;
  const [, state, slot, key] = found;
  let decoded: string | undefined;
  try {
    decoded = key === undefined ? undefined : decodeKey(key);
  } catch {
    return undefined;
  }
  return {
    ...(state === undefined ? {} : { state }),
    slot: slot!,
    ...(decoded === undefined ? {} : { key: decoded }),
  };
};

export const parse = (path: string, root?: string): Parsed | undefined => {
  const top =
    root !== undefined && within(root, path) ? root : path.split('/', 1)[0]!;
  if (top === '') return undefined;
  const rest = path.slice(top.length + 1);
  const segments: Array<Segment> = [];
  if (path.length > top.length)
    for (const text of rest.split('/')) {
      const segment = segmentOf(text);
      if (!segment) return undefined;
      segments.push(segment);
    }
  return { root: top, path: segments };
};

export const within = (ancestor: string, path: string): boolean =>
  path.startsWith(ancestor) &&
  (path.length === ancestor.length || path[ancestor.length] === '/');

export const segmentToward = (
  parent: string,
  path: string,
): Segment | undefined => {
  if (!path.startsWith(`${parent}/`)) return undefined;
  const rest = path.slice(parent.length + 1);
  const end = rest.indexOf('/');
  return segmentOf(end < 0 ? rest : rest.slice(0, end));
};

export const slotIn = (segment: string): string => {
  const start = segment.indexOf(':') + 1;
  const key = segment.indexOf('[', start);
  return key < 0 ? segment.slice(start) : segment.slice(start, key);
};
