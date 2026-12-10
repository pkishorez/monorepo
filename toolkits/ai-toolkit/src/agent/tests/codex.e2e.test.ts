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
import { Effect, Layer, Stream } from 'effect';
import { Codex } from '../../harness/codex/contract/index.ts';
import { layer as codexReal } from '../../harness/codex/real/index.ts';
import { Agent, type Entry, type Request, type RunInput } from '../index.ts';
import { makeAgent } from '../shared/index.ts';
import { codexAdapter } from '../shared/codex.ts';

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

const clean: Omit<RunInput, 'prompt'> = {
  harness: 'codex',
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

const allow = (request: Request) => ({
  decision: { choices: [request.items[0]?.choices[0]?.id ?? 'accept'] },
});

const agentLayer = Layer.effect(
  Agent,
  Effect.gen(function* () {
    return yield* makeAgent({ codex: codexAdapter(yield* Codex) });
  }),
).pipe(Layer.provideMerge(codexReal({ linger: '20 seconds' })));

describe.runIf(e2e)('the Agent against the real codex', () => {
  afterAll(() => {
    rmSync(cwd, { recursive: true, force: true });
    expect(hash()).toBe(before);
  });

  layer(agentLayer, { timeout: TIMEOUT })((it) => {
    it.effect(
      'with a clean setup only the given MCP server has tools',
      () =>
        Effect.gen(function* () {
          const service = yield* Agent;
          const codex = yield* Codex;
          const entries = yield* service
            .run({ ...clean, prompt: 'Reply with the single word: ready' })
            .pipe(Stream.runCollect);
          const session = entries[0]?.session ?? '';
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
          const ended = entries.at(-1)?.event;
          if (ended?._tag !== 'Ended') throw new Error('No Ended');
          expect(ended.status).toBe('completed');
        }),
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

    it.effect(
      'a command approval answered with allow runs the command',
      () =>
        Effect.gen(function* () {
          const service = yield* Agent;
          const asked: Array<string> = [];
          const answer = yield* service.ask({
            ...clean,
            prompt:
              'Run the shell command `touch made.txt` in the current folder, then reply done.',
            onRequest: (request) =>
              Effect.sync(() => {
                asked.push(request.title);
                return { decision: { choices: ['accept'] } };
              }),
          });
          expect(asked.some((title) => title.includes('touch'))).toBe(true);
          expect(answer.status).toBe('completed');
          expect(existsSync(join(cwd, 'made.txt'))).toBe(true);
        }),
      TIMEOUT,
    );

    it.effect(
      'batches add up to the answer',
      () =>
        Effect.gen(function* () {
          const service = yield* Agent;
          const entries: ReadonlyArray<Entry> = [
            ...(yield* service
              .run({
                ...clean,
                prompt: 'Write three short sentences about the sea. No tools.',
                stream: { words: 8, every: '2 seconds' },
              })
              .pipe(Stream.runCollect)),
          ];
          const ended = entries.at(-1)?.event;
          if (ended?._tag !== 'Ended') throw new Error('No Ended');
          expect(ended.status).toBe('completed');
          expect(entries.map((entry) => entry.event._tag)).not.toContain(
            'Drift',
          );
          const main = entries.flatMap((entry) =>
            entry.event._tag === 'Text' &&
            entry.event.channel === 'text' &&
            entry.event.agent === null
              ? [entry.event]
              : [],
          );
          expect(main.length).toBeGreaterThan(1);
          const last = main.at(-1)?.block;
          expect(
            main
              .filter((text) => text.block === last)
              .map((text) => text.text)
              .join(''),
          ).toBe(ended.text);
        }),
      TIMEOUT,
    );
  });
});
