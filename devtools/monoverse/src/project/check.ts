import { parseSync } from 'oxc-parser';
import type { Expression } from 'oxc-parser';
import {
  type Area,
  type Config,
  type Door,
  type Pass,
  areaOf,
  configFile,
  isChecked,
  matches,
  parseConfig,
} from '../shared/config/index.ts';
import { contractFindings } from '../shared/contracts/index.ts';
import {
  type OpenDoors,
  importMessage,
  isDoor,
  judgeImport,
} from '../shared/imports/index.ts';
import {
  type Tree,
  isInside,
  joinPath,
  parentOf,
  relativeTo,
} from '../shared/tree/index.ts';
import { type Step, cyclesOf } from './cycles.ts';
import { type Sources, isSource } from './source.ts';

export type ViolationKind =
  | 'inside'
  | 'door'
  | 'contract'
  | 'restriction'
  | 'cycle'
  | 'unused-door'
  | 'unused-exception'
  | 'stale-restriction';

export interface Violation {
  readonly kind: ViolationKind;
  readonly file: string;
  readonly line: number;
  readonly column: number;
  readonly to?: string;
  readonly specifier?: string;
  readonly message: string;
}

export interface Warning {
  readonly kind: 'loose';
  readonly file: string;
  readonly line: number;
  readonly column: number;
  readonly message: string;
}

export interface Excepted {
  readonly by: 'door' | 'exception';
  readonly file: string;
  readonly line: number;
  readonly column: number;
  readonly to: string;
  readonly specifier: string;
  readonly message: string;
}

export type PackageResult =
  | { readonly _tag: 'Unchecked' }
  | {
      readonly _tag: 'Invalid';
      readonly file: string;
      readonly message: string;
    }
  | ({
      readonly _tag: 'Checked';
    } & Findings);

export interface Findings {
  readonly violations: readonly Violation[];
  readonly warnings: readonly Warning[];
  readonly excepted: readonly Excepted[];
  readonly doors: readonly string[];
}

export interface PackageReport {
  readonly path: string;
  readonly result: PackageResult;
}

export const checkPackage = (
  sources: Sources,
  tree: Tree,
  pkg: string,
): PackageReport => {
  const file = joinPath(pkg, configFile);
  const text = sources.files.has(file) ? sources.read(file) : undefined;
  if (text === undefined) return { path: pkg, result: { _tag: 'Unchecked' } };
  const read = parseConfig(text);
  if (!read.ok)
    return {
      path: pkg,
      result: { _tag: 'Invalid', file, message: read.error },
    };
  return {
    path: pkg,
    result: {
      _tag: 'Checked',
      ...findingsOf(sources, tree, pkg, read.config, file, text),
    },
  };
};

const mostNamed = 3;

const findingsOf = (
  sources: Sources,
  tree: Tree,
  pkg: string,
  config: Config,
  configPath: string,
  configText: string,
): Findings => {
  const used = new Set<Door | Pass>();
  const found: Violation[] = [];
  const excepted: Excepted[] = [];
  const doors = new Set<string>();
  const steps: Step[] = [];
  const doorsOf = doorsByArea(config, pkg);

  for (const file of sources.files) {
    if (!isSource(file) || tree.packageOf(parentOf(file)) !== pkg) continue;
    const from = relativeTo(pkg, file);
    const area = areaOf(config, from);
    if (area === undefined || !isChecked(config, from)) continue;
    const { imports: importsRule, contracts } = area.rules;
    for (let at = file; isInside(at, pkg); at = parentOf(at))
      if (isDoor(at, doorsOf(at), pkg)) doors.add(at);
    const restrictions = [
      ...area.restrictions.filter((r) => matches(from, r.from)),
      ...(area.rules.restrictions ?? []).filter((r) =>
        matches(relativeTo(area.folder, from), r.from),
      ),
    ];
    for (const restriction of restrictions) used.add(restriction);
    const parsed = sources.parse(file);
    if (!parsed) continue;

    for (const { specifier, target, line, column } of parsed.imports) {
      const at = { file, line, column, specifier };
      const own =
        target !== undefined && tree.packageOf(parentOf(target)) === pkg
          ? target
          : undefined;

      if (importsRule && own !== undefined && isSource(own)) {
        const verdict = judgeImport(tree, importsRule, doorsOf(own), file, own);
        const to = relativeTo(pkg, own);
        const exception = verdict.ok
          ? undefined
          : area.exceptions.find(
              (e) => matches(from, e.from) && matches(to, e.to),
            );
        if (exception) used.add(exception);
        const through = verdict.ok ? verdict.door : undefined;
        if (through !== undefined) {
          const door = relativeTo(pkg, through);
          const named =
            verdict.ok && verdict.named
              ? areaOf(config, to)?.doors.find(({ path }) => path === door)
              : undefined;
          if (named) used.add(named);
          excepted.push({
            ...at,
            by: 'door',
            to: own,
            message: `'${specifier}' is beside or above this file, and comes in through the door ${door}${named ? `: ${named.reason}` : '.'}`,
          });
        } else if (exception)
          excepted.push({
            ...at,
            by: 'exception',
            to: own,
            message: `'${specifier}' breaks the rules, and the exception from '${exception.from}' to '${exception.to}' lets it through: ${exception.reason}`,
          });
        else if (!verdict.ok)
          found.push({
            ...at,
            kind: verdict.reason,
            to: own,
            message: importMessage(verdict, specifier, pkg),
          });
        if (exception || (verdict.ok && !verdict.tree))
          steps.push({
            ...at,
            to: own,
            bends: exception !== undefined || through !== undefined,
          });
      }

      const subject = own === undefined ? specifier : relativeTo(pkg, own);
      for (const restriction of restrictions)
        if (matches(subject, restriction.to))
          found.push({
            ...at,
            kind: 'restriction',
            ...(target === undefined ? {} : { to: target }),
            message: `'${specifier}' may not be imported here: ${restriction.reason}`,
          });
    }

    if (contracts) {
      const targets = new Map(
        parsed.imports.map((i) => [i.specifier, i.target] as const),
      );
      for (const { at, message } of contractFindings(
        tree,
        contracts,
        file,
        pkg,
        joinPath(pkg, area.folder),
        parsed.exports,
        (specifier) => targets.get(specifier),
      ))
        found.push({ kind: 'contract', file, ...parsed.at(at), message });
    }
  }

  for (const { step, path } of cyclesOf(tree, pkg, steps))
    found.push({
      kind: 'cycle',
      file: step.file,
      line: step.line,
      column: step.column,
      specifier: step.specifier,
      to: step.to,
      message: `'${step.specifier}' closes a cycle: ${path
        .map((at) => relativeTo(pkg, at))
        .join(
          ' → ',
        )}. Move what they share below one of them, or into a door that imports neither.`,
    });

  const placeOf = entryPlaces(configText);
  const tellUnused = <Entry extends Door | Pass>(
    key: 'doors' | 'exceptions' | 'restrictions',
    kind: ViolationKind,
    entries: (area: Area) => readonly Entry[],
    message: (entry: Entry) => string,
  ) => {
    for (const area of config.areas)
      entries(area).forEach((entry, i) => {
        if (!used.has(entry))
          found.push({
            kind,
            file: configPath,
            ...placeOf(area.name, key, i),
            message: message(entry),
          });
      });
  };
  tellUnused(
    'doors',
    'unused-door',
    (area) => area.doors,
    ({ path }) =>
      `No import needs the door '${path}'. Remove it, or fix its "path".`,
  );
  tellUnused(
    'exceptions',
    'unused-exception',
    (area) => area.exceptions,
    ({ from, to }) =>
      `The exception from '${from}' to '${to}' lets no import through. Remove it, or fix its globs.`,
  );
  tellUnused(
    'restrictions',
    'stale-restriction',
    (area) => area.restrictions,
    ({ from }) =>
      `The restriction from '${from}' covers no file this area checks. Remove it, or fix its "from".`,
  );

  return {
    violations: found.sort(byPlace),
    warnings: config.areas.flatMap((area) => {
      const named = area.doors.length + area.exceptions.length;
      return named > mostNamed
        ? [
            {
              kind: 'loose' as const,
              file: configPath,
              ...placeOf(area.name),
              message: `The area '${area.name}' names ${named} doors and exceptions, and more than ${mostNamed} says its folders do not follow its parts. Move code below what uses it until fewer are needed.`,
            },
          ]
        : [];
    }),
    excepted: excepted.sort(byPlace),
    doors: [...doors].sort(),
  };
};

const doorsByArea = (
  config: Config,
  pkg: string,
): ((path: string) => OpenDoors) => {
  const none: OpenDoors = { area: pkg, folders: [], named: [] };
  const byArea = new Map(
    config.areas.map((area) => [
      area,
      {
        area: joinPath(pkg, area.folder),
        folders: area.rules.imports?.doors ?? [],
        named: area.doors.map(({ path }) => joinPath(pkg, path)),
      },
    ]),
  );
  return (path) => {
    const area = areaOf(config, relativeTo(pkg, path));
    return (area && byArea.get(area)) ?? none;
  };
};

const byPlace = (
  a: { readonly file: string; readonly line: number; readonly column: number },
  b: { readonly file: string; readonly line: number; readonly column: number },
) => a.file.localeCompare(b.file) || a.line - b.line || a.column - b.column;

const entryPlaces = (
  text: string,
): ((
  area: string,
  key?: string,
  index?: number,
) => { readonly line: number; readonly column: number }) => {
  const [statement] = parseSync(
    'config.js',
    `(${text.replace(/^\uFEFF/, ' ')});`,
    {
      preserveParens: false,
    },
  ).program.body;
  const top =
    statement?.type === 'ExpressionStatement'
      ? statement.expression
      : undefined;
  const areas = valueOf(top, 'areas');
  return (area, key, index) => {
    const named = valueOf(areas, area);
    const list = key === undefined ? undefined : valueOf(named, key);
    const entry =
      key === undefined
        ? named
        : list?.type === 'ArrayExpression' && index !== undefined
          ? list.elements[index]
          : undefined;
    const before = text.slice(0, (entry?.start ?? 1) - 1).split('\n');
    return { line: before.length, column: (before.at(-1)?.length ?? 0) + 1 };
  };
};

const valueOf = (
  node: Expression | undefined,
  key: string,
): Expression | undefined =>
  node?.type === 'ObjectExpression'
    ? node.properties
        .filter((property) => property.type === 'Property')
        .findLast(
          (property) =>
            property.key.type === 'Literal' && property.key.value === key,
        )?.value
    : undefined;
