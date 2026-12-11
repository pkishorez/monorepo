import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, realpathSync, statSync } from 'node:fs';
import { join, posix, relative, sep } from 'node:path';
import {
  type CommentReport,
  type PackageReport,
  type Violation,
  configFile,
  isSource,
  joinPath,
  openProject,
  parentOf,
} from '../index.ts';
import {
  type Settings,
  notCleanedKey,
  readSettings,
  workspaceFile,
  workspaceOf,
} from './workspace.ts';

const usage = `Usage: monoverse lint [--staged]

Checks each package's imports against its monoverse.json, and that the
documentation comments of a published package are on what it exports.
Inside a package, checks that package; at the repository root, every
package. --staged checks only the packages that hold a staged file.`;

const main = (args: readonly string[]): number => {
  if (args.includes('--help') || args.includes('-h')) {
    console.log(usage);
    return 0;
  }
  const [command, ...flags] = args;
  const unknown = flags.find((flag) => flag !== '--staged');
  if (command !== 'lint' || unknown !== undefined) {
    console.error(
      command === 'lint'
        ? `monoverse: unknown option ${unknown}\n\n${usage}`
        : `${usage}`,
    );
    return 2;
  }
  const staged = flags.includes('--staged');

  const cwd = realpathSync(process.cwd());
  const git = gitRoot(cwd);
  if (staged && git === undefined) {
    console.error('monoverse: --staged needs a git repository.');
    return 2;
  }
  const root = git ?? cwd;
  const files =
    git === undefined
      ? walk(root)
      : staged
        ? lines(run(root, ['ls-files', '--cached', '-z']))
        : lines(
            run(root, ['ls-files', '-co', '--exclude-standard', '-z']),
          ).filter((file) => isFile(join(root, file)));
  let index: ReadonlyMap<string, string> | undefined;
  const project = openProject({
    root,
    files,
    ...(staged ? { read: (file: string) => index?.get(file) } : {}),
  });
  const isWorkspace = workspaceOf(root);
  const every = files
    .filter((file) => posix.basename(file) === 'package.json')
    .map(parentOf)
    .filter((pkg) => pkg === '' || isWorkspace(pkg))
    .sort();
  const here = posixPath(relative(root, cwd));
  const inside = project.packageOf(here.startsWith('..') ? '' : here);
  let scope = inside === '' ? every : [inside];
  const path = (file: string) => posixPath(relative(cwd, join(root, file)));

  if (staged) {
    const changed = lines(
      run(root, ['diff', '--cached', '--name-only', '--no-renames', '-z']),
    );
    const touched = new Set(changed.map((file) => project.packageOf(file)));
    if (!changed.includes(workspaceFile))
      scope = scope.filter((pkg) => touched.has(pkg));
    const chosen = new Set(scope);
    index = stagedTexts(
      root,
      files.filter(
        (file) =>
          file === workspaceFile ||
          ((isSource(file) ||
            [configFile, 'package.json'].includes(posix.basename(file))) &&
            chosen.has(project.packageOf(file))),
      ),
    );
  }
  if (scope.length === 0) {
    console.log('monoverse: no staged file is in a package.');
    return 0;
  }

  const settingsText = files.includes(workspaceFile)
    ? staged
      ? index?.get(workspaceFile)
      : readFileSync(join(root, workspaceFile), 'utf8')
    : undefined;
  const settings = readSettings(settingsText);
  const comments = project.comments({
    packages: scope,
    ignore: settings.ignore,
  });
  const reports = project.check({ packages: scope });

  const told = new Map<string, string[]>();
  const tellOf = (pkg: string, found: readonly string[]) => {
    if (found.length > 0) told.set(pkg, [...(told.get(pkg) ?? []), ...found]);
  };
  for (const report of reports) tellOf(report.path, tell(report, path));
  for (const report of comments)
    if (!settings.notCleaned.includes(report.name))
      tellOf(
        report.path,
        report.unreachable.map(
          (u) => `${path(u.file)}:${u.line}:${u.column}  ${u.message}`,
        ),
      );
  tellOf(
    '',
    settingsProblems(settings, comments, scope.length === every.length).map(
      ({ name, message }) =>
        `${path(workspaceFile)}:${lineOf(settingsText ?? '', name)}:1  ${message}`,
    ),
  );

  let problems = 0;
  let warnings = 0;
  const warned = new Map(
    reports.map((report) => [report.path, warn(report, path)]),
  );
  for (const pkg of ['', ...scope.filter((at) => at !== '')]) {
    const found = [...(told.get(pkg) ?? []), ...(warned.get(pkg) ?? [])];
    if (found.length === 0) continue;
    problems += told.get(pkg)?.length ?? 0;
    warnings += warned.get(pkg)?.length ?? 0;
    console.log(`${pkg === '' ? '.' : pkg}`);
    for (const line of found) console.log(`  ${line}`);
    console.log('');
  }
  const held = comments.filter(
    ({ name, refused }) => refused > 0 && settings.notCleaned.includes(name),
  );
  if (held.length > 0)
    console.log(
      `monoverse: ${held.reduce((sum, { refused }) => sum + refused, 0)} comments are left in ${held.length} ${held.length === 1 ? 'package' : 'packages'} "${notCleanedKey}" names.`,
    );
  if (inside !== '' && reports[0]?.result._tag === 'Unchecked')
    console.log(
      `monoverse: ${inside} has no monoverse.json, so its imports are not checked.`,
    );
  const packages = `${scope.length} ${scope.length === 1 ? 'package' : 'packages'}`;
  const aside =
    warnings === 0
      ? ''
      : `, and ${warnings} ${warnings === 1 ? 'warning' : 'warnings'}`;
  if (problems === 0) {
    console.log(`monoverse: checked ${packages}, no problems${aside}.`);
    return 0;
  }
  console.log(
    `monoverse: ${problems} ${problems === 1 ? 'problem' : 'problems'} in ${told.size} of ${packages}${aside}.`,
  );
  return 1;
};

const settingsProblems = (
  { notCleaned, problems }: Settings,
  comments: readonly CommentReport[],
  whole: boolean,
): ReadonlyArray<{ readonly name?: string; readonly message: string }> => [
  ...problems.map((message) => ({ message })),
  ...notCleaned.flatMap((name, i) => {
    const say = (message: string) => [{ name, message }];
    if (notCleaned.indexOf(name) !== i)
      return say(`"${notCleanedKey}" names ${name} twice.`);
    const report = comments.find((each) => each.name === name);
    if (report === undefined)
      return whole
        ? say(`"${notCleanedKey}" names ${name}, and no package has that name.`)
        : [];
    return report.refused + report.unreachable.length === 0
      ? say(
          `${name} holds no comment the rules refuse any more. Remove it from "${notCleanedKey}", so none comes back.`,
        )
      : [];
  }),
];

const lineOf = (text: string, name: string | undefined): number => {
  const at = name === undefined ? -1 : text.indexOf(JSON.stringify(name));
  return at === -1 ? 1 : text.slice(0, at).split('\n').length;
};

const tell = (
  { result }: PackageReport,
  path: (file: string) => string,
): readonly string[] => {
  switch (result._tag) {
    case 'Unchecked':
      return [];
    case 'Invalid':
      return [`${path(result.file)}:1:1  ${result.message}`];
    case 'Checked':
      return result.violations.map(
        (v: Violation) => `${path(v.file)}:${v.line}:${v.column}  ${v.message}`,
      );
  }
};

const warn = (
  { result }: PackageReport,
  path: (file: string) => string,
): readonly string[] =>
  result._tag === 'Checked'
    ? result.warnings.map(
        (w) => `${path(w.file)}:${w.line}:${w.column}  warning: ${w.message}`,
      )
    : [];

const envWithoutHookGitDir = (({ GIT_DIR, ...rest }) =>
  rest.GIT_WORK_TREE === undefined ? rest : { GIT_DIR, ...rest })(process.env);

const run = (cwd: string, args: readonly string[]): string =>
  execFileSync('git', args, {
    cwd,
    env: envWithoutHookGitDir,
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'ignore'],
  });

const stagedTexts = (
  root: string,
  files: readonly string[],
): ReadonlyMap<string, string> => {
  const output = execFileSync('git', ['cat-file', '--batch'], {
    cwd: root,
    env: envWithoutHookGitDir,
    input: files.map((file) => `:${file}\n`).join(''),
    maxBuffer: 256 * 1024 * 1024,
    stdio: ['pipe', 'pipe', 'ignore'],
  });
  const texts = new Map<string, string>();
  let at = 0;
  for (const file of files) {
    const end = output.indexOf(10, at);
    if (end === -1) break;
    const header = output.subarray(at, end).toString('utf8');
    at = end + 1;
    const [, type, size] = /^\S+ (\S+) (\d+)$/.exec(header) ?? [];
    if (size === undefined) continue;
    if (type === 'blob')
      texts.set(file, output.subarray(at, at + Number(size)).toString('utf8'));
    at += Number(size) + 1;
  }
  return texts;
};

const gitRoot = (cwd: string): string | undefined => {
  try {
    return realpathSync(run(cwd, ['rev-parse', '--show-toplevel']).trim());
  } catch {
    return undefined;
  }
};

const lines = (output: string): readonly string[] =>
  output.split('\0').filter(Boolean);

const isFile = (path: string): boolean =>
  statSync(path, { throwIfNoEntry: false })?.isFile() ?? false;

const posixPath = (path: string): string =>
  sep === '/' ? path : path.split(sep).join(posix.sep);

const walk = (root: string, dir = ''): readonly string[] =>
  readdirSync(join(root, dir), { withFileTypes: true }).flatMap((entry) => {
    const path = joinPath(dir, entry.name);
    if (entry.isDirectory())
      return ['node_modules', '.git', 'dist'].includes(entry.name)
        ? []
        : walk(root, path);
    return entry.isFile() ? [path] : [];
  });

process.exitCode = main(process.argv.slice(2));
