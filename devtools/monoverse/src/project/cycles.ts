import {
  type Tree,
  isInside,
  moduleOf,
  parentOf,
} from '../shared/tree/index.ts';

export const cyclesOf = (
  tree: Tree,
  pkg: string,
  steps: readonly Step[],
): readonly Cycle[] => {
  const holderOf = (file: string) => moduleOf(tree, parentOf(file), pkg);
  const entryOf = ({ file, to }: Step) =>
    isInside(file, holderOf(to)) ? to : holderOf(to);

  const next = new Map<string, Set<string>>();
  const link = (from: string, to: string) => {
    const known = next.get(from);
    if (known) known.add(to);
    else next.set(from, new Set([to]));
  };
  for (const step of steps) {
    link(step.file, entryOf(step));
    if (holderOf(step.file) !== holderOf(step.to))
      link(holderOf(step.file), entryOf(step));
  }

  const found = new Map<string, Cycle>();
  for (const step of steps) {
    if (!step.bends || isInside(step.file, holderOf(step.to))) continue;
    const back = shortest(next, entryOf(step), [
      holderOf(step.file),
      step.file,
    ]);
    if (back === undefined) continue;
    const key = [...back].sort().join('\0');
    if (!found.has(key))
      found.set(key, { step, path: [...back.slice(-1), ...back] });
  }
  return [...found.values()];
};

export interface Step {
  readonly file: string;
  readonly line: number;
  readonly column: number;
  readonly specifier: string;
  readonly to: string;
  readonly bends: boolean;
}
export interface Cycle {
  readonly step: Step;
  readonly path: readonly string[];
}

const shortest = (
  next: ReadonlyMap<string, ReadonlySet<string>>,
  start: string,
  ends: readonly string[],
): readonly string[] | undefined => {
  const cameFrom = new Map<string, string | undefined>([[start, undefined]]);
  for (const at of cameFrom.keys()) {
    if (ends.includes(at)) {
      const path: string[] = [];
      for (let p: string | undefined = at; p !== undefined; p = cameFrom.get(p))
        path.unshift(p);
      return path;
    }
    for (const to of next.get(at) ?? [])
      if (!cameFrom.has(to)) cameFrom.set(to, at);
  }
  return undefined;
};
