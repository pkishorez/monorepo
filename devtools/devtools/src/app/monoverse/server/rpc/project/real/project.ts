import {
  type PackageResult,
  configFile,
  joinPath,
  parseConfig,
} from '@kestack/monoverse';
import { Effect } from 'effect';

import { isWithin, rootRelative } from '../../contract/index.js';
import {
  Snapshots,
  type Snapshot,
} from '../../../services/snapshots/contract/index.js';
import {
  type Check,
  ProjectRpc,
  WorkspaceReadError,
} from '../contract/index.js';
import { type EngineJob, runEngine } from './engine.js';
import { fileGraph, graphSources } from './file-graph.js';
import { readText } from './read-text.js';
import { analyzeMonorepo } from './workspace/analyze-monorepo.js';

export function openProject(root: string, branch: string | null) {
  return Effect.gen(function* () {
    const snapshots = yield* Snapshots;
    const snapshot = yield* snapshots.open(root, branch);
    const files = yield* listFiles(snapshot);
    const workspace = yield* analyzeMonorepo(snapshot, files);
    const checked = workspace.packages
      .map(({ path }) => rootRelative(path))
      .filter((base) => files.includes(joinPath(base, configFile)));
    const { reports } = yield* engineOnDisk(snapshot, '.', {
      files,
      packages: checked,
      imports: [],
    });
    const checks = new Map(
      reports.map(({ path, result }) => [path, checkOf(result)]),
    );
    const unchecked: Check = { _tag: 'Unchecked' };
    const packages = workspace.packages.map((pkg) => ({
      ...pkg,
      check: checks.get(rootRelative(pkg.path)) ?? unchecked,
    }));
    return { ...workspace, packages, files };
  });
}

export function readPackage(root: string, branch: string | null, path: string) {
  return Effect.gen(function* () {
    const snapshots = yield* Snapshots;
    const snapshot = yield* snapshots.open(root, branch);
    const base = rootRelative(path);
    const all = yield* listFiles(snapshot);
    const files = all.filter((file) => isWithin(file, base));
    if (!files.includes(joinPath(base, 'package.json'))) {
      return yield* new WorkspaceReadError({
        reason: 'package-not-found',
        path,
        message: 'No package.json in this folder.',
      });
    }
    const areas = yield* areasOf(snapshot, files, base);
    const answer = yield* engineOnDisk(snapshot, base, {
      files: all,
      packages: files.includes(joinPath(base, configFile)) ? [base] : [],
      imports: graphSources(files),
    });
    const [report] = answer.reports;
    const found = new Map(answer.imports);
    const imports = fileGraph(files, (file) => found.get(file) ?? []);
    const check: Check =
      report === undefined ? { _tag: 'Unchecked' } : checkOf(report.result);
    return { path: base, files, areas, imports, check };
  });
}

function engineOnDisk(
  snapshot: Snapshot,
  base: string,
  job: Omit<EngineJob, 'root'>,
) {
  return Effect.gen(function* () {
    if (job.packages.length === 0 && job.imports.length === 0)
      return { reports: [], imports: [] };
    const root = yield* Effect.tryPromise({
      try: () => snapshot.onDisk(),
      catch: (cause) =>
        new WorkspaceReadError({
          reason: 'files',
          path: snapshot.root,
          message: `Could not put the branch on disk: ${String(cause)}`,
        }),
    });
    return yield* runEngine({ ...job, root }).pipe(
      Effect.mapError(
        (cause) =>
          new WorkspaceReadError({
            reason: 'imports',
            path: base === '' ? '.' : base,
            message: `Could not read the imports: ${String(cause)}`,
          }),
      ),
    );
  });
}

function checkOf(result: PackageResult): Check {
  switch (result._tag) {
    case 'Unchecked':
      return { _tag: 'Unchecked' };
    case 'Invalid':
      return { _tag: 'Invalid', file: result.file, message: result.message };
    case 'Checked':
      return {
        _tag: 'Checked',
        violations: result.violations.map(
          ({ file, line, column, to, kind, message }) => ({
            from: file,
            line,
            column,
            ...(to === undefined ? {} : { to }),
            reason: kind,
            message,
          }),
        ),
        warnings: result.warnings.map(({ file, line, column, message }) => ({
          from: file,
          line,
          column,
          message,
        })),
        excepted: result.excepted.map(
          ({ file, line, column, to, by, message }) => ({
            from: file,
            line,
            column,
            to,
            by,
            message,
          }),
        ),
        doors: result.doors,
      };
  }
}

function areasOf(
  snapshot: Snapshot,
  files: ReadonlyArray<string>,
  base: string,
) {
  return Effect.tryPromise({
    try: async (): Promise<ReadonlyArray<string>> => {
      const path = joinPath(base, configFile);
      const text = files.includes(path)
        ? await readText(snapshot, path)
        : undefined;
      const read = text === undefined ? undefined : parseConfig(text);
      if (read === undefined || !read.ok) return [base];
      return read.config.areas.map(({ folder }) => joinPath(base, folder));
    },
    catch: (cause) =>
      new WorkspaceReadError({
        reason: 'files',
        path: base === '' ? '.' : base,
        message: `Could not read its monoverse.json: ${String(cause)}`,
      }),
  });
}

function listFiles(snapshot: Snapshot) {
  return Effect.tryPromise({
    try: () => snapshot.list(''),
    catch: (cause) =>
      new WorkspaceReadError({
        reason: 'files',
        path: snapshot.root,
        message: `Could not list the files: ${String(cause)}`,
      }),
  });
}

export const ProjectRpcLive = ProjectRpc.toLayer({
  OpenProject: ({ root, branch }) => openProject(root, branch),
  ReadPackage: ({ root, branch, path }) => readPackage(root, branch, path),
});
