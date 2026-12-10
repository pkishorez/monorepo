import { mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { SessionNotification } from '@agentclientprotocol/sdk/unstable';
import { afterAll, describe, expect, layer } from '@effect/vitest';
import { Effect, Layer, Stream } from 'effect';
import { Antigravity } from '../../harness/antigravity/contract/index.ts';
import { layer as antigravityReal } from '../../harness/antigravity/real/index.ts';
import { Agent, type Entry, type RunInput } from '../index.ts';
import { makeAgent } from '../shared/agent.ts';
import { antigravityAdapter } from '../shared/antigravity.ts';

const e2e = process.env['AI_TOOLKIT_E2E'] === '1';
const TIMEOUT = 180_000;
const cwd = e2e
  ? realpathSync(mkdtempSync(join(tmpdir(), 'ai-toolkit-agent-agy-')))
  : '';

const base: Omit<RunInput, 'prompt'> = {
  harness: 'antigravity',
  cwd,
  model: { id: 'gemini-4-hydrogen', effort: 'low' },
  policy: { level: 'ask' },
  stream: { words: 8, every: '2 seconds' },
};

const LONG =
  'Write a 600-word essay about the history of sailing. No tools, no headings.';

const agentLayer = Layer.effect(
  Agent,
  Effect.gen(function* () {
    const service = yield* Antigravity;
    return yield* makeAgent({ antigravity: antigravityAdapter(service) });
  }),
);

const tags = (entries: ReadonlyArray<Entry>) =>
  entries.map((entry) => entry.event._tag).filter((tag) => tag !== 'Record');

const endedOf = (entries: ReadonlyArray<Entry>) => {
  const last = entries.at(-1)?.event;
  if (last?._tag !== 'Ended') throw new Error('No Ended');
  return last;
};

const configOf = (entries: ReadonlyArray<Entry>) =>
  Object.fromEntries(
    entries.flatMap((entry) => {
      const event = entry.event;
      if (event._tag !== 'Record') return [];
      const update = (event.record as SessionNotification).update;
      return update.sessionUpdate === 'config_option_update'
        ? update.configOptions.map((option) => [option.id, option.currentValue])
        : [];
    }),
  );

describe.runIf(e2e)('the Agent against the real agy', () => {
  afterAll(() => rmSync(cwd, { recursive: true, force: true }));

  layer(
    agentLayer.pipe(
      Layer.provideMerge(antigravityReal({ linger: '5 seconds' })),
    ),
    { timeout: TIMEOUT },
  )((it) => {
    it.effect(
      'batches add up to the answer, with the model and effort applied',
      () =>
        Effect.gen(function* () {
          const service = yield* Agent;
          const entries = [
            ...(yield* service
              .run({
                ...base,
                prompt: 'Write three short sentences about the sea. No tools.',
              })
              .pipe(Stream.runCollect)),
          ];
          const ended = endedOf(entries);
          expect(ended.status).toBe('completed');
          const order = tags(entries);
          expect(order.slice(0, 2)).toEqual(['Started', 'Prompted']);
          expect(order).toContain('Text');
          expect(order).not.toContain('Drift');
          const main = entries.flatMap((entry) =>
            entry.event._tag === 'Text' && entry.event.channel === 'text'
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
          expect(configOf(entries)).toMatchObject({
            model: 'gemini-4-hydrogen',
            thought_level: 'low',
            mode: 'default',
          });
        }),
      TIMEOUT,
    );

    it.effect(
      'cancel ends the Run cancelled',
      () =>
        Effect.gen(function* () {
          const service = yield* Agent;
          let cancelled = false;
          const entries = [
            ...(yield* service.run({ ...base, prompt: LONG }).pipe(
              Stream.tap((entry) => {
                if (entry.event._tag !== 'Text' || cancelled)
                  return Effect.void;
                cancelled = true;
                return service.cancel(entry.session);
              }),
              Stream.runCollect,
            )),
          ];
          expect(cancelled).toBe(true);
          expect(endedOf(entries).status).toBe('cancelled');
        }),
      TIMEOUT,
    );

    it.effect(
      'a steer joins the Run in progress',
      () =>
        Effect.gen(function* () {
          const service = yield* Agent;
          let steered = false;
          const entries = [
            ...(yield* service.run({ ...base, prompt: LONG }).pipe(
              Stream.tap((entry) => {
                if (entry.event._tag !== 'Text' || steered) return Effect.void;
                steered = true;
                return service
                  .send({
                    ...base,
                    session: entry.session,
                    mode: 'steer',
                    prompt:
                      'Stop the essay now. Reply with exactly the word: steered',
                  })
                  .pipe(Stream.runDrain, Effect.forkChild);
              }),
              Stream.runCollect,
            )),
          ];
          const ended = endedOf(entries);
          expect(tags(entries)).toContain('Steered');
          expect(ended.status).toBe('completed');
          expect(ended.text?.toLowerCase()).toContain('steered');
        }),
      TIMEOUT,
    );
  });
});
