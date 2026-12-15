import { Effect, Layer, Schema } from 'effect';
import { Replica } from '@kestack/replica-toolkit';

import {
  BranchesSchema,
  ChangedPathSchema,
  FileDiffSchema,
} from '../server/rpc/git/contract/index.js';
import {
  ImportSchema,
  PackageContentsSchema,
  WorkspaceSchema,
} from '../server/rpc/project/contract/index.js';
import { ProjectEntrySchema } from '../server/rpc/projects/contract/index.js';
import { LookedSchema } from '../server/rpc/shots/contract/index.js';
import {
  Projects,
  type ProjectsProblem,
  type ProjectsService,
} from '../services/projects/contract/index.js';
import { comparisonOf } from './comparison.js';

const ProblemSchema = Schema.Struct({
  message: Schema.String,
  reason: Schema.Literals(['missing', 'not-git', 'failed']),
});

const At = {
  root: Schema.String,
  branch: Schema.NullOr(Schema.String),
};

const kept = {
  error: ProblemSchema,
  persist: false,
  staleTime: '3 seconds',
  gcTime: '30 minutes',
} as const;

const ask = <A>(
  answer: (projects: ProjectsService) => Effect.Effect<A, ProjectsProblem>,
) =>
  Effect.flatMap(Projects, answer).pipe(
    Effect.mapError(({ message, reason }) => ({ message, reason })),
  );

export const ReadProjects = Replica.single('monoverse-projects', {
  ...kept,
  schema: Schema.Struct({ projects: Schema.Array(ProjectEntrySchema) }),
  fetch: () =>
    ask((service) =>
      Effect.map(service.projects(), (projects) => ({ projects })),
    ),
});

const AnalysedSchema = Schema.Struct({
  workspace: WorkspaceSchema,
  links: Schema.Array(ImportSchema),
  cycles: Schema.Array(ImportSchema),
  only: Schema.NullOr(PackageContentsSchema),
});
export type Analysed = typeof AnalysedSchema.Type;

export const ReadAnalysis = Replica.single('monoverse-analysis', {
  ...kept,
  args: Schema.Struct(At),
  schema: AnalysedSchema,
  fetch: (at) =>
    ask((service) =>
      Effect.gen(function* () {
        const analysis = yield* service.analyse(at);
        const only =
          analysis.workspace.kind === 'single-package'
            ? yield* service.readPackage({ ...at, path: '.' })
            : null;
        return { ...analysis, only };
      }),
    ),
});

export const ReadPackage = Replica.single('monoverse-package', {
  ...kept,
  args: Schema.Struct({ ...At, path: Schema.String }),
  schema: PackageContentsSchema,
  fetch: (at) => ask((service) => service.readPackage(at)),
});

export const ReadBranches = Replica.single('monoverse-branches', {
  ...kept,
  args: Schema.Struct({ root: Schema.String }),
  schema: BranchesSchema,
  refetchOnFocus: true,
  fetch: (at) => ask((service) => service.branches(at)),
});

const ComparedSchema = Schema.Struct({
  base: Schema.NullOr(Schema.String),
  blocked: Schema.NullOr(Schema.String),
  files: Schema.Array(ChangedPathSchema),
});
export type Compared = typeof ComparedSchema.Type;

export const ReadChanges = Replica.single('monoverse-changes', {
  ...kept,
  args: Schema.Struct({ ...At, base: Schema.NullOr(Schema.String) }),
  schema: ComparedSchema,
  refetchOnFocus: true,
  fetch: ({ root, branch, base: asked }) =>
    ask((service) =>
      Effect.gen(function* () {
        const branches = yield* service.branches({ root });
        const { base, blocked } = comparisonOf(branches, branch, asked);
        if (base === null || blocked !== null)
          return { base, blocked, files: [] };
        const { files } = yield* service.changes({ root, branch, base });
        return { base, blocked, files };
      }),
    ),
});

const FileReadSchema = Schema.Struct({
  path: Schema.String,
  content: Schema.NullOr(Schema.String),
  diff: Schema.NullOr(FileDiffSchema),
});
export type FileRead = typeof FileReadSchema.Type;

export const ReadFile = Replica.single('monoverse-file', {
  ...kept,
  args: Schema.Struct({
    ...At,
    path: Schema.String,
    since: Schema.NullOr(
      Schema.Struct({ base: Schema.String, deleted: Schema.Boolean }),
    ),
  }),
  schema: FileReadSchema,
  refetchOnFocus: true,
  fetch: ({ root, branch, path, since }) =>
    ask((service) =>
      Effect.all(
        {
          path: Effect.succeed(path),
          content:
            since?.deleted === true
              ? Effect.succeed(null)
              : Effect.map(
                  service.readFile({ root, branch, path }),
                  ({ content, binary }) => (binary === true ? null : content),
                ),
          diff:
            since === null
              ? Effect.succeed(null)
              : service.fileDiff({ root, branch, path, base: since.base }),
        },
        { concurrency: 'unbounded' },
      ),
    ),
});

export const ReadShots = Replica.single('monoverse-shots', {
  ...kept,
  args: Schema.Struct({ ...At, path: Schema.String }),
  schema: LookedSchema,
  fetch: (at) => ask((service) => service.lookAtShots(at)),
});

export const readsLayer = Layer.mergeAll(
  ReadProjects.layer,
  ReadAnalysis.layer,
  ReadPackage.layer,
  ReadBranches.layer,
  ReadChanges.layer,
  ReadFile.layer,
  ReadShots.layer,
);
