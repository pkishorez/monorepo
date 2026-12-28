import { mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { SessionNotification } from '@agentclientprotocol/sdk/unstable';
import { afterAll, describe, expect, it } from '@effect/vitest';
import { Effect, Layer } from 'effect';
import { makeAntigravity } from '../../harness/antigravity/real/index.ts';
import { Agent, makeAgent } from '../index.ts';
import { remember } from './fixtures/prompts.ts';
import { listen, only } from './kit.ts';
import { describeReal } from './real.ts';

const e2e = process.env['AI_TOOLKIT_E2E'] === '1';
const cwd = e2e
  ? realpathSync(mkdtempSync(join(tmpdir(), 'ai-toolkit-agent-agy-')))
  : '';

const base = {
  cwd,
  model: { id: 'gemini-4-hydrogen', effort: 'low' },
  policy: { level: 'ask' },
} as const;

const making = Effect.flatMap(
  makeAntigravity({ linger: '5 seconds' }),
  makeAgent,
);

afterAll(() => {
  if (e2e) rmSync(cwd, { recursive: true, force: true });
});

describeReal('the Agent against the real agy', Layer.effect(Agent, making), {
  base,
  wakes: false,
  nests: false,
});

describe.runIf(e2e)('the settings of the real agy', () => {
  it.live(
    'has the model, effort and mode of the last send',
    () =>
      Effect.gen(function* () {
        const service = yield* making;
        const log = yield* listen(service);
        const { session } = yield* log.play(
          service.start({ ...base, prompt: remember(1) }),
        );
        yield* log.play(
          service.send({
            ...base,
            policy: { level: 'edits' },
            session,
            prompt: remember(2),
          }),
        );
        const config = Object.fromEntries(
          only({ records: log.records(session) }, 'raw').flatMap(
            ({ record }) => {
              const { update } = record as SessionNotification;
              return update?.sessionUpdate === 'config_option_update'
                ? update.configOptions.map((option) => [
                    option.id,
                    option.currentValue,
                  ])
                : [];
            },
          ),
        );
        expect(config).toMatchObject({
          model: 'gemini-4-hydrogen',
          thought_level: 'low',
        });
        expect(config['mode']).not.toBe('default');
      }).pipe(Effect.scoped),
    180_000,
  );
});
