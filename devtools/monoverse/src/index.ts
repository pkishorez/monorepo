import { type CommentReport, checkComments } from './files/comments/index.ts';
import {
  type PackageReport,
  checkImports,
  configFile,
} from './imports/index.ts';
import { type Project, isSource, sourcesOf } from './shared/source/index.ts';
import { listTree, parentOf } from './shared/tree/index.ts';
import { workspaceOf } from './shared/workspace/index.ts';

export const openRepo = (repo: Repo): OpenRepo => {
  const sources = sourcesOf(repo);
  const tree = listTree(repo.files);
  const isWorkspace = repo.isWorkspace ?? workspaceOf(repo.root);
  const workspace = repo.files
    .filter((file) => file === 'package.json' || file.endsWith('/package.json'))
    .map(parentOf)
    .filter((pkg) => pkg === '' || isWorkspace(pkg))
    .sort();
  return {
    workspace,
    packageOf: (path) => tree.packageOf(path),
    imports: () => checkImports(sources, tree, workspace),
    comments: (packages) => checkComments(sources, tree, packages),
  };
};

export { configFile, isSource };

export interface Repo extends Project {
  readonly isWorkspace?: (pkg: string) => boolean;
}

export interface OpenRepo {
  readonly workspace: readonly string[];
  readonly packageOf: (path: string) => string;
  readonly imports: () => readonly PackageReport[];
  readonly comments: (packages: readonly string[]) => readonly CommentReport[];
}

export type { CommentReport, Unreachable } from './files/comments/index.ts';
export type {
  Config,
  Entry,
  Exception,
  For,
  PackageReport,
  Problem,
  Verdict,
} from './imports/index.ts';
