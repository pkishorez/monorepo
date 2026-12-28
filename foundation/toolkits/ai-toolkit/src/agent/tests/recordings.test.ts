import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from '@effect/vitest';
import { Effect, type Scope } from 'effect';
import { makeAntigravity } from '../../harness/antigravity/fake/index.ts';
import { makeClaude } from '../../harness/claude/fake/index.js';
import { makeCodex } from '../../harness/codex/fake/index.ts';
import { makeOpenCode } from '../../harness/opencode/fake/index.ts';
import type { AgentRecord } from '../../projection/index.ts';
import { checkRecords, unfinished } from '../../projection/tests/check.ts';
import { makeAgent, type AgentService } from '../index.ts';
import { firstChoice, listen, rest, still } from './kit.ts';

type Making = Effect.Effect<AgentService, never, Scope.Scope>;

const AGENTS: Readonly<
  Record<string, readonly [Making, ReadonlyArray<string>]>
> = {
  claude: [
    Effect.flatMap(makeClaude(), makeAgent) as Making,
    [
      'create',
      'permission',
      'question',
      'elicitation',
      'answers',
      'cancel',
      'background',
      'subagent',
    ],
  ],
  codex: [
    Effect.flatMap(makeCodex(), makeAgent) as Making,
    [
      'create',
      'approval',
      'answers',
      'cancel',
      'steer',
      'background',
      'subagent',
    ],
  ],
  opencode: [
    Effect.flatMap(makeOpenCode(), makeAgent) as Making,
    ['create', 'permission', 'elicitation', 'cancel', 'background', 'subagent'],
  ],
  antigravity: [
    Effect.flatMap(makeAntigravity(), makeAgent) as Making,
    ['create', 'permission', 'question', 'cancel', 'background', 'subagent'],
  ],
};

const STORED = fileURLToPath(
  new URL('../../projection/tests/stored/', import.meta.url),
);

const freeze = (name: string, records: ReadonlyArray<AgentRecord>) => {
  const file = `${STORED}${name}.jsonl`;
  if (existsSync(file)) return;
  const ids = new Map<string, string>();
  for (const { session, run } of records) {
    ids.set(session, 'session-1');
    if (run !== null && !ids.has(run))
      ids.set(run, `run-${[...ids.keys()].length}`);
  }
  const lines = records.map((record, at) =>
    [...ids].reduce(
      (text, [id, short]) => text.replaceAll(id, short),
      JSON.stringify({ ...record, at }),
    ),
  );
  mkdirSync(STORED, { recursive: true });
  writeFileSync(file, `${lines.join('\n')}\n`);
};

describe('every recording is stored, projected and drawn', () => {
  for (const [harness, [making, prompts]] of Object.entries(AGENTS))
    for (const prompt of prompts)
      it.effect(`${harness} ${prompt}`, () =>
        Effect.gen(function* () {
          const service = yield* making;
          const log = yield* listen(service, (question, session) =>
            prompt === 'cancel'
              ? Effect.as(service.cancel(session), undefined)
              : Effect.succeed(firstChoice(question)),
          );
          const { session } = yield* service.start({
            cwd: '/tmp/opencode-e2e',
            prompt,
          });
          const now = yield* still(log);
          if (now?.status === 'working' && prompt === 'cancel')
            yield* Effect.forkChild(service.cancel(session));
          const left = yield* still(log);
          if (prompt === 'cancel')
            for (const job of left?.jobs ?? [])
              yield* service.stopJob(session, job.id);
          yield* rest(log);
          const records = log.records(session);
          const shown = checkRecords(records);
          expect(unfinished(shown)).toEqual([]);
          expect(shown.items.length).toBeGreaterThan(0);
          if (process.env['AI_TOOLKIT_FREEZE'] === '1')
            freeze(`${harness}-${prompt}`, records);
        }).pipe(Effect.scoped),
      );
});
