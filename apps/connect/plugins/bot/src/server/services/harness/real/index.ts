import { existsSync, mkdirSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { Duration, Effect, Layer, Stream } from 'effect';
import { type AgentService, makeAgent } from '@kestack/ai-toolkit/agent';
import { makeClaude } from '@kestack/ai-toolkit/harness/claude/real';
import { Door } from '../../door/contract/index.ts';
import {
  Harness,
  HarnessFailed,
  type HarnessStatus,
  type Turn,
} from '../contract/index.ts';

const LINGER = Duration.minutes(1);

const BATCH = { words: 40, every: '2 seconds' } as const;

const placesFor = (env: NodeJS.ProcessEnv) => {
  const home = env['HOME'] ?? homedir();
  return [
    ...(env['PATH'] ?? '').split(delimiter),
    join(home, '.local', 'bin'),
    join(home, '.claude', 'local'),
    join(home, '.bun', 'bin'),
    join(home, '.npm-global', 'bin'),
    join(home, '.volta', 'bin'),
    '/opt/homebrew/bin',
    '/usr/local/bin',
    '/usr/bin',
    dirname(process.execPath),
  ].filter((place, at, all) => place !== '' && all.indexOf(place) === at);
};

export const pathFor = (env: NodeJS.ProcessEnv) =>
  placesFor(env).join(delimiter);

export const claudeIn = (env: NodeJS.ProcessEnv): string | undefined =>
  placesFor(env)
    .map((place) =>
      join(place, process.platform === 'win32' ? 'claude.exe' : 'claude'),
    )
    .find(existsSync);

const workFolder = () => {
  const folder = join(
    process.env['PLUGIN_DATA'] ?? join(tmpdir(), 'connect-bot'),
    'work',
  );
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  return folder;
};

export const webTools = (web: Turn['web']) => [
  ...(web.search ? [Harness.WEB_SEARCH] : []),
  ...(web.fetch ? [Harness.WEB_FETCH] : []),
];

export const optionsFor = (
  turn: Turn,
  at: {
    readonly url: string;
    readonly headers: Readonly<Record<string, string>>;
  },
  cwd: string,
) => ({
  cwd,
  prompt: turn.prompt,
  model: { id: turn.model },
  policy: { level: 'ask' as const },
  stream: BATCH,
  setup: {
    defaults: 'none' as const,
    mcp: { [Harness.SERVER]: { url: at.url, headers: at.headers } },
  },
  native: {
    tools: webTools(turn.web),
    systemPrompt: turn.system,
    env: {
      ...process.env,
      PATH: pathFor(process.env),
      ENABLE_TOOL_SEARCH: 'false',
      CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1',
    },
  },
});

const statusOf = (
  agent: AgentService<'claude'>,
): Effect.Effect<HarnessStatus> =>
  agent.status.pipe(
    Effect.map((status): HarnessStatus => {
      if (!status.installed)
        return {
          state: 'missing',
          version: null,
          account: null,
          problem: 'Claude Code is not installed on this Computer.',
          models: [],
        };
      const models = status.models.map(({ id, name }) => ({ id, name }));
      return status.signedIn === false
        ? {
            state: 'signedOut',
            version: status.version ?? null,
            account: null,
            problem: 'Claude Code is signed out on this Computer.',
            models,
          }
        : {
            state: 'ready',
            version: status.version ?? null,
            account: status.account ?? null,
            problem: null,
            models,
          };
    }),
    Effect.catch((failed) =>
      Effect.succeed<HarnessStatus>({
        state: 'broken',
        version: null,
        account: null,
        problem: `Claude Code did not answer: ${failed.message}`,
        models: [],
      }),
    ),
  );

export const harnessOver = (
  agent: AgentService<'claude'>,
  door: Door['Service'],
) =>
  Harness.of({
    status: statusOf(agent),
    run: (turn) =>
      Stream.unwrap(
        Effect.gen(function* () {
          const at = yield* door.open(turn.gate);
          const options = optionsFor(turn, at, workFolder());
          return turn.native === null
            ? agent.run(options)
            : agent.send({ ...options, session: turn.native });
        }).pipe(Effect.mapError(({ why }) => new HarnessFailed({ why }))),
      ).pipe(
        Stream.mapError((failed) =>
          failed instanceof HarnessFailed
            ? failed
            : new HarnessFailed({
                why: String((failed as { message?: string }).message ?? failed),
              }),
        ),
      ),
    respond: (native, request, allow, message) =>
      Effect.ignore(
        agent.respond(native, request.id, {
          decision: { choices: [allow ? 'allow' : 'deny'], text: message },
        }),
      ),
    cancel: (native) => Effect.ignore(agent.cancel(native)),
  });

export const claudeAt = (executable: string | undefined) =>
  Layer.effect(
    Harness,
    Effect.gen(function* () {
      const door = yield* Door;
      const claude = yield* makeClaude({
        linger: LINGER,
        ...(executable === undefined ? {} : { executable }),
      });
      return harnessOver(yield* makeAgent(claude), door);
    }),
  );

export const layer = claudeAt(claudeIn(process.env));
