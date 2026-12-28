import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Effect, Layer } from 'effect';
import { afterAll, describe, expect, it } from 'vitest';
import { CliPlatform } from '@kestack/cli-platform/node';
import { FakeWorld } from '@kestack/kabuki/fake';
import { AssistantData } from '../contract/index.ts';
import type { AgentRecord } from '../contract/index.ts';
import { assistantData } from '../fake/index.ts';
import { databaseAssistantDataLayer } from '../real/index.ts';

const AGENT: AgentRecord = {
  agentId: 'claude',
  list: 'all',
  kind: 'Claude',
  name: 'Claude',
  home: '/Users/ada/.claude',
  model: null,
  effort: null,
  addedAt: 1,
  firstSince: null,
  removedAt: null,
};

const keepsTheContract = (
  using: <A, E>(work: Effect.Effect<A, E, AssistantData>) => Promise<A>,
) =>
  it('keeps an agent, then what changed about it', () =>
    using(
      Effect.gen(function* () {
        const data = yield* AssistantData;
        expect(yield* data.agents).toEqual([]);
        yield* data.keepAgent(AGENT);
        yield* data.keepAgent({ ...AGENT, name: 'Claude work', removedAt: 4 });
        expect(yield* data.agents).toEqual([
          { ...AGENT, name: 'Claude work', removedAt: 4 },
        ]);
      }),
    ));

describe('real', () => {
  const folder = mkdtempSync(join(tmpdir(), 'assistant-data-'));
  afterAll(() => rmSync(folder, { recursive: true, force: true }));

  const opened = (file = 'connect.sqlite') =>
    databaseAssistantDataLayer(file).pipe(
      Layer.provide(
        CliPlatform.layer({ app: 'connect', environment: 'local', folder }),
      ),
    );
  const using = <A, E>(work: Effect.Effect<A, E, AssistantData>) =>
    Effect.runPromise(Effect.scoped(Effect.provide(work, opened())));

  keepsTheContract(using);

  it('still holds it once Connect starts again', () =>
    using(
      Effect.gen(function* () {
        expect(yield* (yield* AssistantData).agents).toHaveLength(1);
      }),
    ));

  it('says why when its file cannot be read, and stops nothing else', () => {
    writeFileSync(join(folder, 'broken.sqlite'), 'not a database'.repeat(99));
    return Effect.runPromise(
      Effect.gen(function* () {
        const { agents } = yield* AssistantData;
        expect(yield* Effect.flip(agents)).toMatchObject({ _tag: 'NotKept' });
      }).pipe(Effect.provide(opened('broken.sqlite')), Effect.scoped),
    );
  });
});

describe('fake', () => {
  const world = FakeWorld.make([assistantData]);
  const using = <A, E>(work: Effect.Effect<A, E, AssistantData>) =>
    Effect.runPromise(Effect.scoped(Effect.provide(work, world.layer)));

  keepsTheContract(using);

  it('says why it keeps nothing while the disk is full', () =>
    using(
      Effect.gen(function* () {
        const data = yield* AssistantData;
        yield* world.control('assistantData', 'StopKeeping', {});
        expect(yield* Effect.flip(data.keepAgent(AGENT))).toMatchObject({
          message: 'The disk of this Computer is full',
        });
        yield* world.control('assistantData', 'KeepAgain', {});
        yield* data.keepAgent(AGENT);
      }),
    ));
});
