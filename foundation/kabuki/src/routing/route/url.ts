import { Schema } from 'effect';
import type { AnyRouteDefinition, RouteEncoded } from './types.ts';

export type Segment =
  | { readonly kind: 'static'; readonly text: string }
  | { readonly kind: 'param'; readonly name: string }
  | { readonly kind: 'splat'; readonly name: string };

export interface Level {
  readonly name: string;
  readonly key: string;
  readonly parent: Level | null;
  readonly definition: AnyRouteDefinition;
  readonly own: ReadonlyArray<Segment>;
  readonly pattern: ReadonlyArray<Segment>;
  readonly params: Schema.Codec<
    Record<string, unknown>,
    Record<string, string>
  >;
  readonly children: Readonly<Record<string, Level>>;
}

export type Value = {
  readonly _tag: string;
  readonly params: Readonly<Record<string, unknown>>;
  readonly query: Readonly<Record<string, unknown>>;
  readonly search?: string;
  readonly child: Value | null;
};

const fail = (message: string): never => {
  throw new Error(`[@kestack/kabuki/routing] ${message}`);
};

export const segmentsOf = (path: string): ReadonlyArray<Segment> =>
  path
    .split('/')
    .filter(Boolean)
    .map((part) =>
      part.startsWith(':')
        ? { kind: 'param', name: part.slice(1) }
        : part.startsWith('*')
          ? { kind: 'splat', name: part.slice(1) }
          : { kind: 'static', text: part },
    );

export const written = (pattern: ReadonlyArray<Segment>): string =>
  `/${pattern
    .map((segment) =>
      segment.kind === 'static'
        ? segment.text
        : `${segment.kind === 'param' ? ':' : '*'}${segment.name}`,
    )
    .join('/')}`;

export const shapeOf = (pattern: ReadonlyArray<Segment>): string =>
  written(pattern).replace(/[:*][^/]*/g, (found) => found[0]!);

export const checkSplat = (name: string, pattern: ReadonlyArray<Segment>) =>
  pattern.forEach(
    (segment, at) =>
      segment.kind === 'splat' &&
      at !== pattern.length - 1 &&
      fail(
        `${name} has a splat that is not its last segment: ${written(pattern)}`,
      ),
  );

const rank = (segment: Segment | undefined) =>
  segment === undefined
    ? 3
    : segment.kind === 'static'
      ? 0
      : segment.kind === 'param'
        ? 1
        : 2;

export const bySpecificity = (
  a: ReadonlyArray<Segment>,
  b: ReadonlyArray<Segment>,
): number => {
  for (let at = 0; at < Math.max(a.length, b.length); at++) {
    const order = rank(a[at]) - rank(b[at]);
    if (order !== 0) return order;
  }
  return 0;
};

export const fit = (
  pattern: ReadonlyArray<Segment>,
  parts: ReadonlyArray<string>,
): Record<string, string> | undefined => {
  const found: Record<string, string> = {};
  for (const [at, segment] of pattern.entries()) {
    if (segment.kind === 'splat') {
      if (parts.length <= at) return undefined;
      found[segment.name] = parts.slice(at).join('/');
      return found;
    }
    const part = parts[at];
    if (part === undefined) return undefined;
    if (segment.kind === 'static' && segment.text !== part) return undefined;
    if (segment.kind === 'param') found[segment.name] = part;
  }
  return pattern.length === parts.length ? found : undefined;
};

export const decodeSegment = (segment: string): string | undefined => {
  try {
    return decodeURIComponent(segment);
  } catch {
    return undefined;
  }
};

export const normaliseBase = (base = '/'): string => {
  const trimmed = base.split('/').filter(Boolean).join('/');
  return trimmed ? `/${trimmed}` : '';
};

export const withoutBase = (base: string, pathname: string): string =>
  base && (pathname === base || pathname.startsWith(`${base}/`))
    ? pathname.slice(base.length) || '/'
    : pathname;

const decoded = <A>(
  schema: Schema.Top,
  raw: unknown,
): { value: A } | undefined => {
  const exit = Schema.decodeUnknownExit(schema as Schema.Codec<A, unknown>)(
    raw,
  );
  return exit._tag === 'Success' ? { value: exit.value } : undefined;
};

const decodeQuery = (
  fields: Schema.Struct.Fields,
  search: URLSearchParams,
): Record<string, unknown> | undefined => {
  const query: Record<string, unknown> = {};
  for (const [key, field] of Object.entries(fields)) {
    const one = Schema.Struct({ [key]: field });
    const raw = search.get(key);
    const read =
      (raw === null
        ? undefined
        : decoded<Record<string, unknown>>(one, { [key]: raw })) ??
      decoded<Record<string, unknown>>(one, {});
    if (!read) return undefined;
    if (key in read.value) query[key] = read.value[key];
  }
  return query;
};

export const valueAt = (
  level: Level,
  found: Record<string, string>,
  search: URLSearchParams,
  whole: string,
): Value | undefined => {
  let value: Value | null = null;
  for (let at: Level | null = level; at; at = at.parent) {
    const own = Object.fromEntries(
      Object.keys(at.definition.params).map((key) => [key, found[key]]),
    );
    const params = decoded<Record<string, unknown>>(at.params, own);
    const query = decodeQuery(at.definition.query, search);
    if (!params || !query) return undefined;
    value = {
      _tag: at.key,
      params: params.value,
      query,
      ...(at.definition.search === 'whole' && { search: whole }),
      child: value,
    };
  }
  return value ?? undefined;
};

export interface Written {
  readonly segments: ReadonlyArray<string>;
  readonly query: ReadonlyArray<readonly [string, string]>;
  readonly search: string | undefined;
}

export const write = (
  levels: Readonly<Record<string, Level>>,
  route: RouteEncoded,
  each?: (level: Level, segments: ReadonlyArray<string>) => void,
): Written => {
  const segments: Array<string> = [];
  const query: Array<readonly [string, string]> = [];
  let search: string | undefined;
  let layer = levels;
  for (let at: RouteEncoded | null = route; at; at = at.child) {
    const level = layer[at._tag];
    if (!level) break;
    for (const segment of level.own)
      segments.push(
        ...(segment.kind === 'static'
          ? [segment.text]
          : segment.kind === 'param'
            ? [String(at.params[segment.name])]
            : String(at.params[segment.name]).split('/')),
      );
    for (const key of Object.keys(level.definition.query))
      if (at.query[key] !== undefined) query.push([key, String(at.query[key])]);
    if (level.definition.search === 'whole') search = at.search ?? '';
    each?.(level, segments);
    layer = level.children;
  }
  return { segments, query, search };
};

export const pathOf = ({ segments, query, search: whole }: Written): string => {
  const search =
    whole ??
    new URLSearchParams(query.map(([key, value]) => [key, value])).toString();
  return `/${segments.map(encodeURIComponent).join('/')}${search ? `?${search}` : ''}`;
};

export const dataUrl = (
  base: string,
  segments: ReadonlyArray<string>,
): string =>
  `${base}/_data/${segments.length === 0 ? 'index' : segments.map(encodeURIComponent).join('/')}.json`;
