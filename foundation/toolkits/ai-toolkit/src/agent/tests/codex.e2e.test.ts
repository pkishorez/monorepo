import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
} from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, layer } from '@effect/vitest';
import { Effect, Layer } from 'effect';
import { Codex } from '../../harness/codex/contract/index.ts';
import { layer as codexReal } from '../../harness/codex/real/index.ts';
import type { Question } from '../../projection/index.ts';
import { Agent, makeAgent, type StartInput } from '../index.ts';
import { ending, listen } from './kit.ts';
import { describeReal } from './real.ts';

const e2e = process.env['AI_TOOLKIT_E2E'] === '1';
const TIMEOUT = 240_000;
const FIXTURES = join(import.meta.dirname, 'fixtures');
const CONFIG = join(homedir(), '.codex', 'config.toml');
const cwd = e2e
  ? realpathSync(mkdtempSync(join(tmpdir(), 'ai-toolkit-agent-codex-')))
  : '';

const hash = () =>
  existsSync(CONFIG)
    ? createHash('sha256').update(readFileSync(CONFIG)).digest('hex')
    : '';

const before = e2e ? hash() : '';

const clean: Omit<StartInput<'codex'>, 'prompt'> = {
  cwd,
  model: { id: 'gpt-6-luna', effort: 'low' },
  policy: { level: 'ask' },
  setup: {
    defaults: 'none',
    skills: [join(FIXTURES, 'skills')],
    mcp: {
      fixture: { command: process.execPath, args: [join(FIXTURES, 'mcp.mjs')] },
    },
  },
};

const wait = (ms: number) =>
  Effect.promise(() => new Promise((done) => setTimeout(done, ms)));

const allow = (request: Question) => ({
  decision: { choices: [request.items[0]?.choices[0]?.id ?? 'accept'] },
});

const agentLayer = Layer.effect(
  Agent,
  Effect.gen(function* () {
    return yield* makeAgent(yield* Codex);
  }),
).pipe(Layer.provideMerge(codexReal({ linger: '20 seconds' })));

afterAll(() => {
  if (!e2e) return;
  rmSync(cwd, { recursive: true, force: true });
  expect(hash()).toBe(before);
});

describeReal('the Agent against the real codex', agentLayer, {
  base: {
    cwd,
    model: { id: 'gpt-6-luna', effort: 'low' },
    policy: { level: 'ask' },
  },
  wakes: false,
  nests: true,
});

describe.runIf(e2e)('the setup of the real codex', () => {
  layer(agentLayer, { timeout: TIMEOUT, excludeTestServices: true })((it) => {
    it.effect(
      'with a clean setup only the given MCP server has tools',
      () =>
        Effect.gen(function* () {
          const service = yield* Agent;
          const codex = yield* Codex;
          const log = yield* listen(service);
          const played = yield* log.play(
            service.start({
              ...clean,
              prompt: 'Reply with the single word: ready',
            }),
          );
          const { session } = played;
          const status = yield* codex.request(session, 'mcpServerStatus/list', {
            threadId: session,
            detail: 'toolsAndAuthOnly',
          });
          const withTools = status.data
            .filter((server) => Object.keys(server.tools).length > 0)
            .map((server) => server.name);
          expect(withTools).toEqual(['fixture']);
          expect(
            Object.keys(
              status.data.find((server) => server.name === 'fixture')?.tools ??
                {},
            ),
          ).toEqual(['pick_colour']);
          expect(ending(played).status).toBe('completed');
        }).pipe(Effect.scoped),
      TIMEOUT,
    );

    it.effect(
      'ask uses the given skill',
      () =>
        Effect.gen(function* () {
          const service = yield* Agent;
          const answer = yield* service.ask({
            ...clean,
            prompt:
              'What is the secret pelican word? Load your pelican skill to find out, then reply with the word only.',
            onRequest: (request) => Effect.succeed(allow(request)),
          });
          expect(answer.status).toBe('completed');
          expect(answer.text).toContain('MARMALADE-42');
        }),
      TIMEOUT,
    );

    it.effect(
      'an MCP tool call is approved, then its elicitation waits for the reply',
      () =>
        Effect.gen(function* () {
          const service = yield* Agent;
          const asked: Array<string> = [];
          const answer = yield* service.ask({
            ...clean,
            prompt:
              'Call the pick_colour tool once, then reply with exactly what it returned.',
            onRequest: (request) =>
              Effect.gen(function* () {
                asked.push(request.kind);
                if (request.items.some((item) => item.id === 'colour')) {
                  yield* wait(2500);
                  return { colour: { choices: ['blue'] } };
                }
                return allow(request);
              }),
          });
          expect(asked).toEqual(['approval', 'question']);
          expect(answer.status).toBe('completed');
          expect(answer.text).toContain('blue');
          const waited = Number(/waited_ms=(\d+)/.exec(answer.text)?.[1]);
          expect(waited).toBeGreaterThanOrEqual(2000);
        }),
      TIMEOUT,
    );
  });
});
