import { parseSync } from 'oxc-parser';
import {
  type Comment,
  type Judged,
  type Surface,
  commentVerdicts,
  isPublished,
  surfaceOf,
} from '../shared/comments/index.ts';
import { matches } from '../shared/config/index.ts';
import {
  type Tree,
  joinPath,
  parentOf,
  relativeTo,
} from '../shared/tree/index.ts';
import { type Sources, isSource } from './source.ts';

export interface Unreachable {
  readonly file: string;
  readonly line: number;
  readonly column: number;
  readonly message: string;
}

export interface CommentReport {
  readonly path: string;
  readonly name: string;
  readonly refused: number;
  readonly unreachable: readonly Unreachable[];
}

export const checkComments = (
  sources: Sources,
  tree: Tree,
  packages: readonly string[],
  ignore: readonly string[],
): readonly CommentReport[] => {
  const filesOf = new Map(packages.map((pkg) => [pkg, [] as string[]]));
  for (const file of sources.files)
    if (isSource(file)) filesOf.get(tree.packageOf(parentOf(file)))?.push(file);
  return packages.map((pkg) =>
    reportOf(sources, tree, pkg, filesOf.get(pkg) ?? [], ignore),
  );
};

const reportOf = (
  sources: Sources,
  tree: Tree,
  pkg: string,
  files: readonly string[],
  ignore: readonly string[],
): CommentReport => {
  const manifest = manifestOf(sources, pkg);
  const published = isPublished(manifest);
  let refused = 0;
  const documented: Documented[] = [];
  for (const file of files) {
    if (ignore.some((glob) => matches(file, glob))) continue;
    const text = sources.read(file);
    if (text === undefined) continue;
    const { comments, program } = parseSync(file, text);
    const docs: Array<Judged<Comment>> = [];
    for (const judged of commentVerdicts({
      comments,
      program,
      text,
      published,
    })) {
      if (judged.verdict.kind === 'doc') docs.push(judged);
      else if (judged.verdict.kind !== 'allowed') refused += 1;
    }
    if (docs.length > 0) documented.push({ file, text, docs });
  }

  const reached =
    documented.length > 0
      ? reachedFrom(sources, tree, pkg, entriesOf(manifest, pkg, files))
      : new Map<string, ReadonlySet<string>>();
  return {
    path: pkg,
    name: manifest?.name ?? pkg,
    refused,
    unreachable: documented.flatMap(({ file, text, docs }) =>
      docs.flatMap(({ comment, verdict }) => {
        if (verdict.kind !== 'doc' || reached.get(file)?.has(verdict.name))
          return [];
        const before = text.slice(0, comment.start).split('\n');
        return {
          file,
          line: before.length,
          column: (before.at(-1)?.length ?? 0) + 1,
          message: `This documentation comment is on ${verdict.name}, which no one can import: the package.json "exports" do not lead to it. Say it in code, or move the note to this package's docs/.`,
        };
      }),
    ),
  };
};

interface Documented {
  readonly file: string;
  readonly text: string;
  readonly docs: ReadonlyArray<Judged<Comment>>;
}

interface Manifest {
  readonly name?: string;
  readonly exports?: unknown;
}

const manifestOf = (sources: Sources, pkg: string): Manifest | undefined => {
  try {
    return JSON.parse(sources.read(joinPath(pkg, 'package.json')) ?? '');
  } catch {
    return undefined;
  }
};

const entriesOf = (
  manifest: Manifest | undefined,
  pkg: string,
  files: readonly string[],
): readonly string[] => {
  const targets = targetsIn(manifest?.exports).map((target) =>
    target.replace(/^\.\//, ''),
  );
  return files.filter((file) =>
    targets.some((target) => isTarget(relativeTo(pkg, file), target)),
  );
};

const targetsIn = (value: unknown): readonly string[] =>
  typeof value === 'string'
    ? [value]
    : typeof value === 'object' && value !== null
      ? Object.values(value).flatMap(targetsIn)
      : [];

const isTarget = (path: string, target: string): boolean => {
  const star = target.indexOf('*');
  if (star === -1) return path === target;
  return (
    path.length >= target.length &&
    path.startsWith(target.slice(0, star)) &&
    path.endsWith(target.slice(star + 1))
  );
};

const starred = '*';

const reachedFrom = (
  sources: Sources,
  tree: Tree,
  pkg: string,
  entries: readonly string[],
): ReadonlyMap<string, ReadonlySet<string>> => {
  const reached = new Map<string, Set<string>>();
  const surfaces = new Map<string, Surface | undefined>();
  const surfaceIn = (file: string): Surface | undefined => {
    if (!surfaces.has(file)) {
      const text = sources.read(file);
      surfaces.set(
        file,
        text === undefined
          ? undefined
          : surfaceOf(parseSync(file, text).program),
      );
    }
    return surfaces.get(file);
  };

  const asked = new Set<string>();
  const ask = (file: string, specifier: string, name: string | undefined) => {
    const target = sources.resolve(file, specifier);
    if (
      target !== undefined &&
      isSource(target) &&
      tree.packageOf(parentOf(target)) === pkg
    )
      visit(target, name);
  };
  const visit = (file: string, name: string | undefined): void => {
    const key = `${name ?? ''}\0${file}`;
    if (asked.has(key)) return;
    asked.add(key);
    const surface = surfaceIn(file);
    if (surface === undefined) return;
    if (name === undefined || name === starred)
      for (const each of surface.exports.keys())
        if (name === undefined || each !== 'default') visit(file, each);
    for (const star of surface.stars)
      if (name === undefined) ask(file, star, starred);
      else if (name !== 'default' && !surface.exports.has(name))
        ask(file, star, name);
    const to = name === undefined ? undefined : surface.exports.get(name);
    if (typeof to === 'object') ask(file, to.from, to.name);
    if (typeof to !== 'string') return;
    const { locals, imports } = surface.reach(to);
    const known = reached.get(file) ?? new Set();
    reached.set(file, known);
    for (const local of locals) known.add(local);
    for (const { from, name: imported } of imports) ask(file, from, imported);
  };
  for (const entry of entries) visit(entry, undefined);
  return reached;
};
