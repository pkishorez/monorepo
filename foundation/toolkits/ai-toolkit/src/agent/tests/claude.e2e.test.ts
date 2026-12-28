import { mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, layer } from '@effect/vitest';
import { Effect, Layer } from 'effect';
import { makeClaude } from '../../harness/claude/real/index.js';
import { Agent, makeAgent, type StartInput } from '../index.ts';
import { ending, lastText, listen, only } from './kit.ts';
import { describeReal } from './real.ts';

const e2e = process.env['AI_TOOLKIT_E2E'] === '1';
const TIMEOUT = 180_000;
const FIXTURES = join(import.meta.dirname, 'fixtures');
const cwd = e2e
  ? realpathSync(mkdtempSync(join(tmpdir(), 'ai-toolkit-agent-')))
  : '';

const clean: Omit<StartInput<'claude'>, 'prompt'> = {
  cwd,
  model: { id: 'haiku' },
  policy: { level: 'ask' },
  setup: {
    defaults: 'none',
    skills: [join(FIXTURES, 'skills')],
    mcp: {
      fixture: { command: process.execPath, args: [join(FIXTURES, 'mcp.mjs')] },
    },
  },
};

const agent = Layer.effect(
  Agent,
  Effect.flatMap(makeClaude({ linger: '5 seconds' }), makeAgent),
);

afterAll(() => {
  if (e2e) rmSync(cwd, { recursive: true, force: true });
});

describeReal('the Agent against the real claude', agent, {
  base: { cwd, model: { id: 'haiku' }, policy: { level: 'ask' } },
  wakes: true,
  nests: true,
});

describe.runIf(e2e)('the setup of the real claude', () => {
  layer(agent, { timeout: TIMEOUT, excludeTestServices: true })((it) => {
    it.effect(
      'with a clean setup it sees only the given skill and MCP server',
      () =>
        Effect.gen(function* () {
          const service = yield* Agent;
          const log = yield* listen(service);
          const played = yield* log.play(
            service.start({
              ...clean,
              prompt:
                'List the names of your skills and of your MCP tools, comma separated, nothing else.',
            }),
          );
          const init = only(played, 'raw').flatMap(({ record }) => {
            const one = record as {
              type?: string;
              subtype?: string;
              mcp_servers?: ReadonlyArray<{ name: string }>;
            };
            return one.type === 'system' && one.subtype === 'init' ? [one] : [];
          })[0];
          expect(init?.mcp_servers?.map((server) => server.name)).toEqual([
            'fixture',
          ]);
          expect(ending(played).status).toBe('completed');
          expect(lastText(played).toLowerCase()).toContain('pelican');
          expect(lastText(played)).toContain('pick_colour');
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
            prompt: 'What is the secret pelican word? Use your skill.',
            onRequest: () =>
              Effect.succeed({ decision: { choices: ['allow'] } }),
          });
          expect(answer.status).toBe('completed');
          expect(answer.text).toContain('MARMALADE-42');
        }),
      TIMEOUT,
    );

    it.effect(
      'an MCP elicitation waits for the reply',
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
                  yield* Effect.promise(
                    () => new Promise((done) => setTimeout(done, 3000)),
                  );
                  return { colour: { choices: ['blue'] } };
                }
                return { decision: { choices: ['allow'] } };
              }),
          });
          expect(asked).toContain('question');
          expect(answer.status).toBe('completed');
          expect(answer.text).toContain('blue');
          const waited = Number(/waited_ms=(\d+)/.exec(answer.text)?.[1]);
          expect(waited).toBeGreaterThanOrEqual(3000);
        }),
      TIMEOUT,
    );
  });
});
