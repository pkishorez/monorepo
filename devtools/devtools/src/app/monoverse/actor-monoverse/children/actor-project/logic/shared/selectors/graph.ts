import {
  isWithin,
  rootRelative,
} from '../../../../../../server/rpc/contract/index.js';
import type {
  PackageContents,
  Workspace,
} from '../../../../../../server/rpc/project/contract/index.js';
import type { Analysed } from '../../../../../../replica/index.js';
import type { Link } from '../../../../../../services/projects/contract/index.js';

type Check = Workspace['packages'][number]['check'];

export interface GraphPackage {
  readonly path: string;
  readonly name: string;
  readonly check: Check;
}

export interface Problem {
  readonly from: string;
  readonly message: string;
  readonly to?: string | undefined;
  readonly line?: number | undefined;
  readonly column?: number | undefined;
}

export interface Graph {
  readonly base: string;
  readonly files: ReadonlyArray<string>;
  readonly packages: ReadonlyArray<GraphPackage>;
  readonly areas: ReadonlyArray<string>;
  readonly links: ReadonlyArray<Link>;
  readonly broken: ReadonlyArray<Problem>;
  readonly warned: ReadonlyArray<Problem>;
}

const problemsOf = (path: string, check: Check): ReadonlyArray<Problem> => {
  if (check._tag === 'Unchecked') return [];
  return check._tag === 'Invalid'
    ? [
        {
          from: path,
          message: `Its monoverse.json cannot be read: ${check.message}`,
        },
      ]
    : check.violations;
};

const warningsOf = (check: Check): ReadonlyArray<Problem> =>
  check._tag === 'Checked' ? check.warnings : [];

export const repoGraph = ({ workspace, links, cycles }: Analysed): Graph => {
  const packages = workspace.packages.map(({ path, name, check }) => ({
    path: rootRelative(path),
    name,
    check,
  }));
  return {
    base: '',
    files: workspace.files,
    packages,
    areas: packages.map(({ path }) => path),
    links,
    broken: [
      ...cycles.map(([from, to]) => ({
        from,
        to,
        message: `In a Package cycle: ${from} depends on ${to}, which leads back to it.`,
      })),
      ...packages.flatMap(({ path, check }) => problemsOf(path, check)),
    ],
    warned: packages.flatMap(({ check }) => warningsOf(check)),
  };
};

export const packageGraph = ({
  path,
  files,
  areas,
  imports,
  check,
}: PackageContents): Graph => ({
  base: path,
  files,
  packages: [],
  areas,
  links: imports,
  broken: problemsOf(path, check),
  warned: warningsOf(check),
});

export const packageHolding = (
  { packages }: Graph,
  path: string,
): string | undefined =>
  packages
    .filter((one) => one.path !== '' && isWithin(path, one.path))
    .sort((one, other) => other.path.length - one.path.length)[0]?.path;
