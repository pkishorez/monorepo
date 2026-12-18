import { execFileSync } from 'node:child_process';
import { readdirSync, realpathSync, statSync } from 'node:fs';
import { join, posix, relative, sep } from 'node:path';
import { configFile, isSource, openRepo } from '../index.ts';
import { joinPath } from '../shared/tree/index.ts';

const usage = `Usage: monoverse lint [--staged]

Checks every import against the monoverse.json of each package, and that
the documentation comments of a published package are on what it exports.
Inside a package, prints that package's problems; at the repository root,
every package's. --staged reads the files as staged, for a commit hook.`;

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
        : usage,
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
  const texts = staged
    ? stagedTexts(
        root,
        files.filter(
          (file) =>
            isSource(file) ||
            [configFile, 'package.json', 'tsconfig.json'].includes(
              posix.basename(file),
            ),
        ),
      )
    : undefined;
  const repo = openRepo({
    root,
    files,
    ...(texts === undefined ? {} : { read: (file: string) => texts.get(file) }),
  });

  const here = posixPath(relative(root, cwd));
  const inside = repo.packageOf(here.startsWith('..') ? '' : here);
  const scope = inside === '' ? repo.workspace : [inside];
  const shown = new Set(scope);
  const path = (file: string) => posixPath(relative(cwd, join(root, file)));

  const told = new Map<string, string[]>();
  const tell = (pkg: string, line: string) => {
    if (!shown.has(pkg)) return;
    told.set(pkg, [...(told.get(pkg) ?? []), line]);
  };
  const reports = repo.imports();
  for (const report of reports)
    for (const p of report.problems)
      tell(report.path, `${path(p.file)}:${p.line}:${p.column}  ${p.message}`);
  for (const report of repo.comments(scope))
    for (const u of report.unreachable)
      tell(report.path, `${path(u.file)}:${u.line}:${u.column}  ${u.message}`);

  let problems = 0;
  for (const pkg of scope) {
    const found = told.get(pkg) ?? [];
    if (found.length === 0) continue;
    problems += found.length;
    console.log(pkg === '' ? '.' : pkg);
    for (const line of found) console.log(`  ${line}`);
    console.log('');
  }
  const checked = reports.filter(
    (report) => report.checked && shown.has(report.path),
  ).length;
  if (inside !== '' && checked === 0)
    console.log(
      `monoverse: ${inside} has no ${configFile}, so only its documentation comments are checked.`,
    );
  const packages = `${checked} ${checked === 1 ? 'package' : 'packages'}`;
  if (problems === 0) {
    console.log(`monoverse: checked ${packages}, no problems.`);
    return 0;
  }
  console.log(
    `monoverse: ${problems} ${problems === 1 ? 'problem' : 'problems'} in ${told.size} ${told.size === 1 ? 'package' : 'packages'}.`,
  );
  return 1;
};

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
