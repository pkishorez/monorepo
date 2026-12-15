import type { AnyActor, Blueprint } from '../../../actor/index.ts';
import { parse as read, within as under } from './segments.ts';
import type { Path as Of, Parsed } from './segments.ts';

export type { Parsed, Segment } from './segments.ts';

/** An Instance's Path, carrying its Actor's type so only its Messages can be Sent to it. */
export type Path<A = AnyActor> = Of<A>;

/**
 * Its root and one segment per Child, each key decoded.
 *
 * The root is everything before the first `/`: a root whose name holds a `/`
 * is read through `check`, which knows the root's name.
 */
const parse = (path: Path<any>): Parsed => {
  const parsed = read(path);
  if (!parsed) throw new TypeError(`[@kestack/kabuki] ${path} is not a Path`);
  return parsed;
};

/** The parent's Path; none for the root. */
const parent = (path: Path<any>): Path | undefined =>
  parse(path).path.length === 0
    ? undefined
    : (path.slice(0, path.lastIndexOf('/')) as Path);

/** The Instance's place in the root's Blueprint: its Path without keys, `App/Inside:downloads/files`. */
const place = (path: Path<any>): string => {
  const { root, path: segments } = parse(path);
  return [
    root,
    ...segments.map(({ state, slot }) =>
      state === undefined ? slot : `${state}:${slot}`,
    ),
  ].join('/');
};

/** Whether `path` is `ancestor` or below it. */
const within = (ancestor: Path<any>, path: Path<any>): boolean =>
  under(ancestor, path);

/**
 * `text` as a Path of the root's tree, if the root's Blueprint has a Child at
 * every segment: written at the top, or in the State it names, with a key
 * exactly when it is held under one.
 *
 * Says nothing of whether an Instance is there now.
 */
const check = (root: AnyActor, text: string): Path | undefined => {
  if (!under(root.name, text)) return undefined;
  const parsed = read(text, root.name);
  if (!parsed) return undefined;
  let here: Blueprint | undefined = root.blueprint;
  for (const { state, slot, key } of parsed.path) {
    if (!here) return undefined;
    const level: Blueprint['top'] | undefined =
      state === undefined ? here.top : own(here.state, state);
    const child: Blueprint['top']['children'][string] | undefined =
      level && own(level.children, slot);
    if (!child) return undefined;
    if ((key !== undefined) !== (child.kind === 'each' || child.keyed))
      return undefined;
    here = child.blueprint;
  }
  return text as Path;
};

const own = <T>(record: Readonly<Record<string, T>>, key: string) =>
  Object.hasOwn(record, key) ? record[key] : undefined;

/**
 * An Instance's Path: where it lives, as one path from the root.
 *
 * It is fixed when the Instance is made. A Child made again has the Path of the
 * one before it.
 */
export const Path = { parse, parent, place, within, check };
