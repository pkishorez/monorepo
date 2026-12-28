import { mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, layer } from '@effect/vitest';
import { Effect, Layer } from 'effect';
import { makeOpenCode } from '../../harness/opencode/real/index.ts';
import { Agent, makeAgent, type StartInput } from '../index.ts';
import { startModel } from './fixtures/model.ts';
import { ending, lastText, listen, only } from './kit.ts';
import { describeReal } from './real.ts';

const e2e = process.env['AI_TOOLKIT_E2E'] === '1';
const TIMEOUT = 120_000;
const FIXTURES = join(import.meta.dirname, 'fixtures');
const folder = (prefix: string) =>
  e2e ? realpathSync(mkdtempSync(join(tmpdir(), prefix))) : '';
const cwd = folder('ai-toolkit-opencode-');
const settings = folder('ai-toolkit-opencode-config-');
const model = e2e ? await startModel() : undefined;

const content = JSON.stringify({
  providers: {
    mock: {
      name: 'Mock',
      package: '@opencode/ai/providers/openai-compatible',
      settings: {
        apiKey: 'mock',
        baseURL: `http://127.0.0.1:${model?.port ?? 0}/v1`,
      },
      models: {
        'mock-1': {
          name: 'Mock 1',
          capabilities: {
            tools: true,
            input: ['text'],
            output: ['text'],
            temperature: true,
          },
        },
      },
    },
  },
  skills: [join(FIXTURES, 'skills', 'skills')],
});

const base: Omit<StartInput<'opencode'>, 'prompt'> = {
  cwd,
  model: { id: 'mock/mock-1' },
};

const clean: Omit<StartInput<'opencode'>, 'prompt'> = {
  ...base,
  setup: {
    defaults: 'none',
    skills: [join(FIXTURES, 'skills')],
    mcp: {
      fixture: { command: process.execPath, args: [join(FIXTURES, 'mcp.mjs')] },
    },
    instructions: 'Always say ZEBRA-42.',
  },
};

const agentLayer = Layer.effect(
  Agent,
  Effect.flatMap(
    makeOpenCode({
      linger: '5 seconds',
      defaults: 'none',
      host: {
        config: { directory: settings, project: false, claude: false, content },
        instructions: { claude: false },
      },
    }),
    makeAgent,
  ),
);

afterAll(() => {
  model?.close();
  if (!e2e) return;
  rmSync(cwd, { recursive: true, force: true });
  rmSync(settings, { recursive: true, force: true });
});

describeReal('the Agent against the real OpenCode', agentLayer, {
  base: { cwd, model: { id: 'mock/mock-1' }, policy: { level: 'ask' } },
  wakes: true,
  nests: true,
});

describe.runIf(e2e)('the setup of the real OpenCode', () => {
  layer(agentLayer, { timeout: TIMEOUT, excludeTestServices: true })((it) => {
    it.effect(
      'a clean Run sees only the given skill and its instructions',
      () =>
        Effect.gen(function* () {
          const service = yield* Agent;
          const answer = yield* service.ask({
            ...clean,
            prompt: 'SETUP',
            onRequest: () => Effect.succeed(null),
          });
          expect(answer.status).toBe('completed');
          expect(answer.text).toBe('skills=pelican instructions=yes');
        }),
      TIMEOUT,
    );

    it.effect(
      'an MCP server given to a Run is there on the next one too, and its form is answered',
      () =>
        Effect.gen(function* () {
          const service = yield* Agent;
          const kinds: Array<string> = [];
          const answer = yield* service.ask({
            ...clean,
            prompt: 'COLOUR',
            onRequest: (request) =>
              Effect.sync(() => {
                kinds.push(request.kind);
                return { colour: { choices: ['blue'] } };
              }),
          });
          expect(kinds).toEqual(['question']);
          expect(answer.status).toBe('completed');
          expect(answer.text).toContain('blue');
          const asked: Array<string> = [];
          const log = yield* listen(service, () =>
            Effect.sync(() => {
              asked.push('asked');
              return { colour: { choices: ['red'] } };
            }),
          );
          const again = yield* log.play(
            service.send({
              ...clean,
              session: answer.session,
              prompt: 'COLOUR',
            }),
          );
          expect(asked).toEqual(['asked']);
          expect(lastText(again)).toContain('red');
        }).pipe(Effect.scoped),
      TIMEOUT,
    );

    it.effect(
      'always allows for the session, not the project',
      () =>
        Effect.gen(function* () {
          const service = yield* Agent;
          const asked: Array<string> = [];
          const always = {
            ...base,
            policy: { level: 'ask' as const },
            onRequest: () =>
              Effect.sync(() => {
                asked.push('asked');
                return { decision: { choices: ['always'] } };
              }),
          };
          const first = yield* service.ask({ ...always, prompt: 'SHELL' });
          expect(asked).toHaveLength(1);
          const log = yield* listen(service);
          const again = yield* log.play(
            service.send({ ...base, session: first.session, prompt: 'SHELL' }),
          );
          expect(only(again, 'asked')).toEqual([]);
          expect(ending(again).status).toBe('completed');
          yield* service.ask({ ...always, prompt: 'SHELL' });
          expect(asked).toHaveLength(2);
        }).pipe(Effect.scoped),
      TIMEOUT,
    );
  });
});
