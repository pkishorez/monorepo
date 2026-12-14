import { execFile } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Effect, Layer } from 'effect';
import { type ModelChoice, Models } from '@kestack/connect-plugin/server';
import { Judge, JudgeAway } from '../contract/index.ts';

const away = (why: string) => new JudgeAway({ why });

const TIMEOUT = 5 * 60_000;

const LIMIT = 16 * 1024 * 1024;

export const claudeArgs: ReadonlyArray<string> = [
  '-p',
  '--output-format',
  'json',
  '--tools',
  '',
  '--strict-mcp-config',
  '--setting-sources',
  '',
  '--disable-slash-commands',
  '--no-session-persistence',
];

export const argsFor = (
  models: ReadonlyArray<ModelChoice>,
): ReadonlyArray<string> => {
  const chosen = models.find(({ provider }) => provider === 'claude');
  return chosen === undefined
    ? claudeArgs
    : [...claudeArgs, '--model', chosen.model];
};

interface Ran {
  readonly missing: boolean;
  readonly code: number;
  readonly out: string;
  readonly err: string;
}

const run = (cwd: string, prompt: string, args: ReadonlyArray<string>) =>
  Effect.callback<Ran>((resume) => {
    const child = execFile(
      'claude',
      [...args],
      { cwd, timeout: TIMEOUT, maxBuffer: LIMIT, encoding: 'utf8' },
      (error, out, err) => {
        const code =
          error === null ? 0 : typeof error.code === 'number' ? error.code : 1;
        resume(
          Effect.succeed({
            missing: error !== null && error.code === 'ENOENT',
            code,
            out,
            err,
          }),
        );
      },
    );
    child.stdin?.on('error', () => undefined);
    child.stdin?.end(prompt);
    return Effect.sync(() => void child.kill('SIGKILL'));
  });

const record = (value: unknown): Record<string, unknown> =>
  typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)
    : {};

export const answerOf = (
  out: string,
): { readonly text: string } | { readonly why: string } => {
  const parsed = (() => {
    try {
      return record(JSON.parse(out) as unknown);
    } catch {
      return null;
    }
  })();
  if (parsed === null)
    return { why: 'Claude Code gave an answer that could not be read.' };
  const text = typeof parsed['result'] === 'string' ? parsed['result'] : '';
  if (parsed['is_error'] === true) {
    if (/log ?in|sign ?in|auth|api key|credential/i.test(text))
      return { why: 'Claude Code is not signed in on this Computer.' };
    return { why: `Claude Code could not answer: ${text.slice(0, 200)}` };
  }
  return text.trim() === '' ? { why: 'Claude Code gave no answer.' } : { text };
};

export const claude = Layer.effect(
  Judge,
  Effect.map(Models, (models) => ({
    ask: (prompt: string) =>
      Effect.acquireUseRelease(
        Effect.tryPromise({
          try: () => mkdtemp(join(tmpdir(), 'library-judge-')),
          catch: () => away('A folder for Claude Code could not be made.'),
        }),
        (cwd) =>
          Effect.gen(function* () {
            const ran = yield* run(cwd, prompt, argsFor(yield* models.list));
            if (ran.missing)
              return yield* away(
                'Claude Code is not installed on this Computer.',
              );
            const answer = answerOf(ran.out);
            if ('text' in answer && ran.code === 0) return answer.text;
            if ('why' in answer && ran.out.trim() !== '')
              return yield* away(answer.why);
            const said = ran.err.trim().split('\n').slice(-1)[0] ?? '';
            return yield* away(
              /log ?in|sign ?in|auth/i.test(said)
                ? 'Claude Code is not signed in on this Computer.'
                : `Claude Code stopped: ${said.slice(0, 200) || `exit ${ran.code}`}`,
            );
          }),
        (cwd) =>
          Effect.promise(() => rm(cwd, { recursive: true, force: true })),
      ),
  })),
);
