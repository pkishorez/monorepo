import { execFile } from 'node:child_process';
import { mkdir, realpath, rm } from 'node:fs/promises';
import { dirname } from 'node:path';
import { Duration, Effect, Layer, Option } from 'effect';
import {
  Git,
  GitError,
  type GitFailure,
  type GitState,
  type LocalBranch,
  type Target,
  type Worktree,
} from '../contract/index.ts';

const WITHIN = Duration.seconds(20);

const env = {
  ...process.env,
  GIT_TERMINAL_PROMPT: '0',
  GIT_OPTIONAL_LOCKS: '0',
  LC_ALL: 'C',
};

const KINDS: ReadonlyArray<readonly [RegExp, GitFailure]> = [
  [/is not a valid branch name|not a valid ref name/i, 'badName'],
  [
    /would be overwritten|local changes|untracked working tree files/i,
    'changes',
  ],
  [/already checked out|already used by worktree|is checked out at/i, 'busy'],
  [/already exists/i, 'exists'],
  [
    /\.lock'?: File exists|unable to create .*\.lock|cannot lock ref/i,
    'locked',
  ],
  [
    /invalid reference|did not match any|unknown revision|not a valid object|not found/i,
    'missing',
  ],
];

export const kindOf = (said: string): GitFailure =>
  KINDS.find(([pattern]) => pattern.test(said))?.[1] ?? 'other';

const run = (cwd: string, args: ReadonlyArray<string>) =>
  Effect.callback<string, GitError>((resume) => {
    execFile(
      'git',
      [...args],
      { cwd, env, timeout: Duration.toMillis(WITHIN), maxBuffer: 16 << 20 },
      (error, stdout, stderr) => {
        if (error === null) return resume(Effect.succeed(stdout));
        const detail = stderr.trim() || error.message || 'git failed';
        resume(Effect.fail(new GitError({ kind: kindOf(detail), detail })));
      },
    );
  });

const asked = <A>(effect: Effect.Effect<A, GitError>) =>
  Effect.map(Effect.option(effect), Option.getOrNull);

const real = (path: string) =>
  Effect.promise(() => realpath(path).catch(() => path));

const lines = (output: string) => output.split('\n').filter((line) => line);

const worktreesOf = (folder: string) =>
  Effect.gen(function* () {
    const output = yield* run(folder, [
      'worktree',
      'list',
      '--porcelain',
      '-z',
    ]);
    const found: Array<{ path: string; branch: string | null; gone: boolean }> =
      [];
    for (const field of output.split('\0')) {
      const current = found.at(-1);
      if (field.startsWith('worktree '))
        found.push({ path: field.slice(9), branch: null, gone: false });
      else if (current === undefined) continue;
      else if (field.startsWith('branch refs/heads/'))
        current.branch = field.slice(18);
      else if (field === 'bare' || field.startsWith('prunable'))
        current.gone = true;
    }
    return yield* Effect.forEach(
      found.filter(({ gone }) => !gone),
      ({ path, branch }): Effect.Effect<Worktree> =>
        Effect.map(real(path), (at) => ({ path: at, branch })),
    );
  });

const localOf = (folder: string) =>
  Effect.map(
    run(folder, [
      'for-each-ref',
      '--format=%(refname:lstrip=2)%00%(objectname)%00%(upstream:lstrip=2)',
      'refs/heads',
    ]),
    (output) =>
      lines(output).map((line): LocalBranch => {
        const [name = '', commit = '', upstream = ''] = line.split('\0');
        return { name, commit, upstream: upstream === '' ? null : upstream };
      }),
  );

const remoteOf = (folder: string) =>
  Effect.map(
    run(folder, [
      'for-each-ref',
      '--format=%(refname:lstrip=2)%00%(symref)',
      'refs/remotes',
    ]),
    (output) =>
      lines(output)
        .map((line) => line.split('\0'))
        .filter(([, symref]) => !symref)
        .map(([name = '']) => name),
  );

const read = (folder: string) =>
  asked(
    Effect.gen(function* () {
      const top = yield* real(
        (yield* run(folder, ['rev-parse', '--show-toplevel'])).trim(),
      );
      const head = yield* run(folder, ['symbolic-ref', '--quiet', 'HEAD']).pipe(
        Effect.map((ref) => ref.trim().replace(/^refs\/heads\//, '')),
        Effect.orElseSucceed(() => null),
      );
      const commit = yield* run(folder, [
        'rev-parse',
        '--verify',
        '--quiet',
        'HEAD',
      ]).pipe(
        Effect.map((sha) => sha.trim() || null),
        Effect.orElseSucceed(() => null),
      );
      const status = yield* run(top, ['status', '--porcelain', '-z']);
      return {
        top,
        branch: head,
        commit,
        changed: status !== '',
        local: yield* localOf(folder),
        remote: yield* remoteOf(folder),
        worktrees: yield* worktreesOf(folder),
      } satisfies GitState;
    }),
  );

const targetArgs = (to: Target): ReadonlyArray<string> =>
  'branch' in to
    ? ['--end-of-options', to.branch]
    : [
        '-c',
        to.create,
        to.track ? '--track' : '--no-track',
        '--end-of-options',
        to.from,
      ];

const switchTo: Git['Service']['switchTo'] = (folder, to) =>
  'commit' in to
    ? Effect.asVoid(
        run(folder, ['switch', '--detach', '--end-of-options', to.commit]),
      )
    : Effect.asVoid(run(folder, ['switch', ...targetArgs(to)]));

const removeWorktree = (folder: string, at: string) =>
  Effect.gen(function* () {
    yield* Effect.ignore(
      run(folder, ['worktree', 'remove', '--force', '--end-of-options', at]),
    );
    yield* Effect.promise(() =>
      rm(at, { recursive: true, force: true }).catch(() => undefined),
    );
    yield* Effect.ignore(run(folder, ['worktree', 'prune']));
  });

const addWorktree: Git['Service']['addWorktree'] = (folder, at, to) =>
  Effect.gen(function* () {
    yield* Effect.tryPromise({
      try: () => mkdir(dirname(at), { recursive: true }),
      catch: (error) => new GitError({ kind: 'other', detail: String(error) }),
    });
    const args =
      'branch' in to
        ? ['--end-of-options', at, to.branch]
        : [
            '-b',
            to.create,
            to.track ? '--track' : '--no-track',
            '--end-of-options',
            at,
            to.from,
          ];
    yield* run(folder, ['worktree', 'add', ...args]);
  });

const dropBranch = (folder: string, name: string, commit: string) =>
  Effect.gen(function* () {
    const ref = `refs/heads/${name}`;
    const listed = yield* run(folder, ['worktree', 'list', '--porcelain']);
    if (lines(listed).includes(`branch ${ref}`)) return;
    yield* run(folder, ['update-ref', '-d', ref, commit]);
  }).pipe(Effect.ignore);

const isBranchName = (folder: string, name: string) =>
  name.startsWith('-')
    ? Effect.succeed(false)
    : run(folder, ['check-ref-format', '--branch', name]).pipe(
        Effect.map((checked) => checked.trim() === name),
        Effect.orElseSucceed(() => false),
      );

export const GitReal = Layer.succeed(
  Git,
  Git.of({
    read,
    switchTo,
    addWorktree,
    removeWorktree,
    dropBranch,
    renameBranch: (folder, from, to) =>
      Effect.asVoid(
        run(folder, ['branch', '--move', '--end-of-options', from, to]),
      ),
    isBranchName,
  }),
);
