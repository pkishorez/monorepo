import { posix } from 'node:path';
import {
  type Config,
  type Entry,
  type Exception,
  configFile,
  readConfig,
} from './config/index.ts';
import {
  type Step,
  cyclesOf,
  doorsOf,
  excepts,
  exportOf,
  judgeInside,
  mayImport,
  splitGuest,
} from './judge/index.ts';
import { type Import, type Sources, isSource } from '../shared/source/index.ts';
import {
  type Tree,
  joinPath,
  matches,
  parentOf,
  relativeTo,
} from '../shared/tree/index.ts';

export const checkImports = (
  sources: Sources,
  tree: Tree,
  workspace: readonly string[],
): readonly PackageReport[] => {
  const manifests = new Map(
    workspace.map((pkg) => [pkg, manifestOf(sources, pkg)]),
  );
  const named = new Map<string, string>();
  for (const [pkg, { name }] of manifests)
    if (name !== undefined) named.set(name, pkg);

  const reports = new Map<string, Collected>();
  const reportOf = (pkg: string): Collected => {
    const known = reports.get(pkg);
    if (known) return known;
    const made: Collected = { checked: false, problems: [], imports: [] };
    reports.set(pkg, made);
    return made;
  };
  const filesOf = new Map<string, string[]>(workspace.map((pkg) => [pkg, []]));
  for (const file of sources.files)
    if (isSource(file)) filesOf.get(tree.packageOf(parentOf(file)))?.push(file);

  const configs = new Map<string, Config>();
  for (const pkg of workspace) {
    const file = joinPath(pkg, configFile);
    const text = sources.files.has(file) ? sources.read(file) : undefined;
    if (text === undefined) continue;
    const read = readConfig(text);
    const report = reportOf(pkg);
    report.checked = true;
    if (read.ok) configs.set(pkg, read.config);
    else
      report.problems.push({
        file,
        line: read.line,
        column: 1,
        message: read.message,
      });
  }

  for (const [pkg, config] of configs)
    checkPackage(sources, tree, pkg, config, {
      files: filesOf.get(pkg) ?? [],
      manifest: manifests.get(pkg) ?? {},
      isPackage: (dir) => manifests.has(dir),
      names: [...named.keys()],
      report: reportOf(pkg),
    });

  const guarded = [...configs].filter(([, config]) =>
    config.exports.some((entry) => entry.for !== '*'),
  );
  if (guarded.length > 0)
    for (const [pkg, files] of filesOf) {
      const name = manifests.get(pkg)?.name ?? pkg;
      for (const file of files)
        for (const each of sources.parse(file)?.imports ?? []) {
          const asked = askedPackage(each.specifier);
          const provider = asked && named.get(asked.name);
          const config =
            provider === undefined ? undefined : configs.get(provider);
          if (config === undefined || provider === pkg || asked === undefined)
            continue;
          const entry = exportOf(config.exports, asked.subpath);
          if (entry === undefined || entry.for === '*') continue;
          const from = relativeTo(pkg, file);
          if (mayImport(entry.for, name, from)) {
            if (configs.has(pkg))
              reportOf(pkg).imports.push(
                passed(each, file, 'guest', entry.why),
              );
            continue;
          }
          reportOf(pkg).problems.push({
            file,
            line: each.line,
            column: each.column,
            message: `'${each.specifier}' is for ${entry.for.join(', ')}, not ${name}.${entry.why === undefined ? '' : ` ${entry.why}`} See ${joinPath(provider ?? '', configFile)}.`,
          });
        }
    }

  return [...reports]
    .map(([path, report]) => ({
      path,
      name: manifests.get(path)?.name,
      ...report,
    }))
    .sort((a, b) => a.path.localeCompare(b.path));
};

export interface PackageReport {
  readonly path: string;
  readonly name: string | undefined;
  readonly checked: boolean;
  readonly problems: readonly Problem[];
  readonly imports: readonly Verdict[];
}

export interface Problem {
  readonly file: string;
  readonly line: number;
  readonly column: number;
  readonly message: string;
}

export interface Verdict {
  readonly file: string;
  readonly line: number;
  readonly column: number;
  readonly specifier: string;
  readonly to: string | undefined;
  readonly by: 'same' | 'child' | 'door' | 'exception' | 'outside' | 'guest';
  readonly why: string | undefined;
}

interface Collected {
  checked: boolean;
  readonly problems: Problem[];
  readonly imports: Verdict[];
}

interface Manifest {
  readonly name?: string;
  readonly exports?: unknown;
}

interface Around {
  readonly files: readonly string[];
  readonly manifest: Manifest;
  readonly isPackage: (dir: string) => boolean;
  readonly names: readonly string[];
  readonly report: Collected;
}

const checkPackage = (
  sources: Sources,
  tree: Tree,
  pkg: string,
  config: Config,
  { files, manifest, isPackage, names, report }: Around,
): void => {
  const covered = (path: string) =>
    config.covers === undefined ||
    config.covers.globs.some((glob) => matches(relativeTo(pkg, path), glob));
  const used = new Set<Entry | Exception>();
  const steps: Step[] = [];
  const excused = new Map<Step, Exception>();
  const configPath = joinPath(pkg, configFile);
  const atConfig = (line: number, message: string) =>
    report.problems.push({ file: configPath, line, column: 1, message });

  for (const file of files) {
    if (!covered(file)) continue;
    for (const each of sources.parse(file)?.imports ?? []) {
      const to = each.target;
      if (to === undefined || !isSource(to)) continue;
      const into = tree.packageOf(parentOf(to));
      if (into !== pkg) {
        if (isPackage(into) && isRelative(each.specifier))
          report.problems.push({
            file,
            line: each.line,
            column: each.column,
            message: `'${each.specifier}' reaches into ${into}, another package. Import it by its package name, through its exports.`,
          });
        continue;
      }
      if (!covered(to)) {
        report.imports.push(passed(each, file, 'outside', undefined));
        continue;
      }
      const judged = judgeInside({ tree, pkg, config }, file, to);
      if ('problem' in judged) {
        report.problems.push({
          file,
          line: each.line,
          column: each.column,
          message:
            judged.problem === 'inside'
              ? `'${each.specifier}' reaches inside ${judged.module}. Import its index file, or open a door for it in monoverse.json.`
              : `'${each.specifier}' is beside or above this file, and no door lets it through. Move it below what uses it, or open a door for it in monoverse.json.`,
        });
        continue;
      }
      const by = judged.by;
      const why =
        by === 'door'
          ? judged.entry.why
          : by === 'exception'
            ? judged.exception.why
            : undefined;
      if (by === 'door') used.add(judged.entry);
      if (by === 'exception') used.add(judged.exception);
      report.imports.push(passed(each, file, by, why));
      const step: Step = {
        file,
        line: each.line,
        column: each.column,
        specifier: each.specifier,
        to,
        bends: by === 'door' || by === 'exception',
      };
      steps.push(step);
      const exception = config.exceptions.find((one) =>
        excepts(one, relativeTo(pkg, file), relativeTo(pkg, to)),
      );
      if (exception !== undefined) excused.set(step, exception);
    }
  }

  const asBend = new Map(
    steps.map((step) => [{ ...step, bends: excused.has(step) }, step]),
  );
  for (const { step } of cyclesOf(tree, pkg, [...asBend.keys()])) {
    const exception = excused.get(asBend.get(step) ?? step);
    if (exception !== undefined) used.add(exception);
  }
  const kept = steps.filter((step) => !excused.has(step));
  for (const { step, path } of cyclesOf(tree, pkg, kept))
    report.problems.push({
      file: step.file,
      line: step.line,
      column: step.column,
      message: `'${step.specifier}' closes a cycle: ${path
        .map((at) => relativeTo(pkg, at))
        .join(
          ' → ',
        )}. Move what they share below one of them, or into a door that imports neither.`,
    });

  const inPackage = files.map((file) => relativeTo(pkg, file));
  const places = new Set(inPackage.flatMap((file) => doorsOf(file)));
  for (const glob of config.covers?.globs ?? [])
    if (!inPackage.some((file) => matches(file, glob)))
      atConfig(
        config.covers?.line ?? 1,
        `"covers" names '${glob}', which holds no source file.`,
      );
  for (const entry of config.folders) {
    if (![...places].some((place) => posix.matchesGlob(place, entry.key)))
      atConfig(
        entry.line,
        `"folders"."${entry.key}" matches no folder with an index file, and no source file.`,
      );
    else if (!used.has(entry))
      atConfig(
        entry.line,
        `"folders"."${entry.key}" lets nothing through: no import comes in by it. Remove it.`,
      );
  }
  for (const exception of config.exceptions)
    if (!used.has(exception))
      atConfig(
        exception.line,
        `The exception from '${exception.from}' to '${exception.to}' lets nothing through. Remove it.`,
      );
  const exported = exportKeys(manifest.exports);
  for (const entry of config.exports) {
    if (!exported.includes(entry.key))
      atConfig(
        entry.line,
        `"exports"."${entry.key}" is not in package.json "exports" (${exported.join(', ') || 'none'}).`,
      );
    if (entry.for === '*') continue;
    for (const guest of entry.for) {
      const { pkg: wanted } = splitGuest(guest);
      if (!names.some((name) => posix.matchesGlob(name, wanted)))
        atConfig(
          entry.line,
          `"exports"."${entry.key}" names '${guest}', and no package in the workspace has that name.`,
        );
    }
  }
};

const passed = (
  { specifier, target, line, column }: Import,
  file: string,
  by: Verdict['by'],
  why: string | undefined,
): Verdict => ({ file, line, column, specifier, to: target, by, why });

const isRelative = (specifier: string): boolean =>
  specifier === '.' ||
  specifier === '..' ||
  specifier.startsWith('./') ||
  specifier.startsWith('../') ||
  specifier.startsWith('/');

const askedPackage = (
  specifier: string,
): { readonly name: string; readonly subpath: string } | undefined => {
  if (isRelative(specifier) || specifier.startsWith('#')) return undefined;
  const parts = specifier.split('/');
  const size = specifier.startsWith('@') ? 2 : 1;
  if (parts.length < size) return undefined;
  const rest = parts.slice(size).join('/');
  return {
    name: parts.slice(0, size).join('/'),
    subpath: rest === '' ? '.' : `./${rest}`,
  };
};

const exportKeys = (exports: unknown): readonly string[] => {
  if (typeof exports === 'string' || Array.isArray(exports)) return ['.'];
  if (typeof exports !== 'object' || exports === null) return [];
  const keys = Object.keys(exports);
  return keys.some((key) => key.startsWith('.')) ? keys : ['.'];
};

const manifestOf = (sources: Sources, pkg: string): Manifest => {
  try {
    const text = sources.read(joinPath(pkg, 'package.json'));
    const json: unknown = JSON.parse(text ?? '');
    return typeof json === 'object' && json !== null ? (json as Manifest) : {};
  } catch {
    return {};
  }
};
