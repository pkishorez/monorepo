import { mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, layer } from '@effect/vitest';
import { Effect, Layer, Stream } from 'effect';
import { layer as claudeReal } from '../../harness/claude/real/index.js';
import { agent as projector } from '../../projection/index.ts';
import { Agent, type Entry, type RunInput } from '../index.ts';
import { layer as agentLayer } from '../shared/index.ts';

const e2e = process.env['AI_TOOLKIT_E2E'] === '1';
const TIMEOUT = 180_000;
const FIXTURES = join(import.meta.dirname, 'fixtures');
const cwd = e2e
  ? realpathSync(mkdtempSync(join(tmpdir(), 'ai-toolkit-agent-')))
  : '';

const clean: Omit<RunInput, 'prompt'> = {
  harness: 'claude',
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

const tags = (entries: ReadonlyArray<Entry>) =>
  entries.map((entry) => entry.event._tag);

describe.runIf(e2e)('the Agent against the real claude', () => {
  afterAll(() => rmSync(cwd, { recursive: true, force: true }));

  layer(agentLayer().pipe(Layer.provide(claudeReal({ linger: '5 seconds' }))), {
    timeout: TIMEOUT,
  })((it) => {
    it.effect(
      'with a clean setup it sees only the given skill and MCP server',
      () =>
        Effect.gen(function* () {
          const service = yield* Agent;
          const entries = yield* service
            .run({
              ...clean,
              prompt:
                'List the names of your skills and of your MCP tools, comma separated, nothing else.',
            })
            .pipe(Stream.runCollect);
          const init = [...entries].flatMap((entry) => {
            const event = entry.event;
            if (event._tag !== 'Record') return [];
            const record = event.record as {
              type?: string;
              subtype?: string;
              mcp_servers?: ReadonlyArray<{ name: string }>;
            };
            return record.type === 'system' && record.subtype === 'init'
              ? [record]
              : [];
          })[0];
          expect(init?.mcp_servers?.map((server) => server.name)).toEqual([
            'fixture',
          ]);
          const ended = entries.at(-1)?.event;
          if (ended?._tag !== 'Ended') throw new Error('No Ended');
          expect(ended.status).toBe('completed');
          expect(ended.text?.toLowerCase()).toContain('pelican');
          expect(ended.text).toContain('pick_colour');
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

    it.effect(
      'batches add up to the answer and project on their own',
      () =>
        Effect.gen(function* () {
          const service = yield* Agent;
          const entries = [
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
          expect(tags(entries)).not.toContain('Drift');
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
          const messages = entries.flatMap((entry, index) => {
            const message = projector.project({ id: String(index), entry });
            return message === undefined ? [] : [message];
          });
          expect(
            messages.some((message) =>
              message.parts.some((part) => part.type === 'text'),
            ),
          ).toBe(false);
        }),
      TIMEOUT,
    );
  });
});
