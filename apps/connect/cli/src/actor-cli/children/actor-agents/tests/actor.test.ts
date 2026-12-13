import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Context, Effect, Layer, type Scope, SubscriptionRef } from 'effect';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Runtime } from '@kestack/kabuki';
import { Agents as AgentsService } from '../../../../services/agents/contract/index.js';
import { agents } from '../../../../services/agents/fake/index.js';
import { Store } from '../../../../services/store/contract/index.js';
import { layer as storeLayer } from '../../../../services/store/real/index.js';
import { Agents } from '../index.js';

const made: Array<string> = [];
afterEach(() => {
  for (const at of made.splice(0)) rmSync(at, { recursive: true, force: true });
});

const where = () => {
  const root = mkdtempSync(join(tmpdir(), 'kc2-agents-'));
  made.push(root);
  return {
    db: join(root, 'ke-connect.db'),
    backups: join(root, 'backups'),
    version: '1.0.0',
    host: 'Ada-MacBook.local',
    shortHost: 'Ada-MacBook',
  };
};

const eventually = (assertion: () => void) =>
  Effect.promise(() => vi.waitFor(assertion, { timeout: 3_000, interval: 5 }));

const running = (options: ReturnType<typeof where>) =>
  Effect.gen(function* () {
    const store = Context.get(yield* Layer.build(storeLayer(options)), Store);
    const fake = Context.get(
      yield* Layer.build(
        Layer.unwrap(
          Effect.map(SubscriptionRef.make(agents.initial), agents.layer),
        ),
      ),
      AgentsService,
    );
    const layer = Layer.mergeAll(
      Layer.succeed(Store, store),
      Layer.succeed(AgentsService, fake),
    );
    const runtime = yield* Runtime.scoped(Agents, { input: undefined, layer });
    yield* eventually(() => expect(runtime.root.state._tag).toBe('Ready'));
    return { store, agents: fake, runtime };
  });

const live = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

describe('the Agents settings', () => {
  it('loses no agent turned on while another is turned on at once', () =>
    live(
      Effect.gen(function* () {
        const { store, agents: service } = yield* running(where());
        yield* Effect.all(
          [
            service.setAgent('claude', true),
            service.setAgent('codex', true),
            service.setAgent('opencode', true),
          ],
          { concurrency: 'unbounded' },
        );
        expect([...(yield* store.agentsOn)].sort()).toEqual([
          'claude',
          'codex',
          'opencode',
        ]);
      }),
    ));

  it('comes back with what it kept, and offers only the Models of agents turned on', () =>
    live(
      Effect.gen(function* () {
        const options = where();
        yield* Effect.scoped(
          Effect.gen(function* () {
            const { agents: service } = yield* running(options);
            yield* service.setAgent('claude', true);
            yield* service.setAgent('codex', true);
            yield* service.setModels([
              { provider: 'claude', model: 'opus' },
              { provider: 'codex', model: 'gpt', effort: 'high' },
            ]);
            yield* service.setAgent('codex', false);
          }),
        );
        const { agents: service } = yield* running(options);
        expect(yield* service.models).toEqual([
          { provider: 'claude', model: 'opus' },
        ]);
        const providers = yield* service.providers;
        expect(
          providers.filter(({ on }) => on).map(({ provider }) => provider),
        ).toEqual(['claude']);
      }),
    ));

  it('refuses a Model of an agent that is off, and one listed twice', () =>
    live(
      Effect.gen(function* () {
        const { agents: service } = yield* running(where());
        yield* service.setAgent('claude', true);
        expect(
          (yield* Effect.flip(
            service.setModels([{ provider: 'codex', model: 'gpt' }]),
          )).why,
        ).toBe('Turn codex on before adding gpt');
        expect(
          (yield* Effect.flip(
            service.setModels([
              { provider: 'claude', model: 'opus' },
              { provider: 'claude', model: 'opus', effort: 'low' },
            ]),
          )).why,
        ).toBe('opus is listed twice');
      }),
    ));
});
