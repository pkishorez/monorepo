import {
  Duration,
  Effect,
  Exit,
  Layer,
  Redacted,
  Scope,
  Semaphore,
} from 'effect';
import { type AgentService, makeAgent } from '@kestack/ai-toolkit/agent';
import { makeAntigravity } from '@kestack/ai-toolkit/harness/antigravity/real';
import { makeClaude } from '@kestack/ai-toolkit/harness/claude/real';
import { makeCodex } from '@kestack/ai-toolkit/harness/codex/real';
import { makeOpenCode } from '@kestack/ai-toolkit/harness/opencode/real';
import type {
  Provider,
  ProviderFound,
  ProviderState,
} from '@kestack/connect-protocol/agent';
import { Secrets } from '../../secrets/contract/index.js';
import { Store } from '../../store/contract/index.js';
import { AgentsRefused } from '@kestack/connect-protocol/agent';
import { Agents } from '../contract/index.js';
import { choicesOf, keptOf, offIn, onOf, PROVIDERS, twiceIn } from './setup.js';

const STATUS_WITHIN = Duration.seconds(20);

export const OPENROUTER = 'openrouter';

export const OPENROUTER_ENV = 'OPENROUTER_API_KEY';

export const CODEX_ARGS = [
  'shell_tool',
  'view_image',
  'image_generation',
  'browser_use',
  'computer_use',
  'in_app_browser',
].flatMap((feature) => ['--disable', feature]);

const refused = (why: string) => new AgentsRefused({ why });

const messageOf = (cause: unknown) =>
  typeof cause === 'object' && cause !== null && 'message' in cause
    ? String(cause.message)
    : String(cause);

const UNKNOWN: ProviderFound = {
  _tag: 'Installed',
  version: null,
  signedIn: 'unknown',
  account: null,
  models: [],
};

export const foundOf = (
  status: Effect.Success<AgentService['status']>,
): ProviderFound =>
  !status.installed
    ? { _tag: 'Missing' }
    : {
        _tag: 'Installed',
        version: status.version ?? null,
        signedIn: status.signedIn,
        account: status.account ?? null,
        models: status.models.map((model) => ({
          id: model.id,
          name: model.name,
          efforts: [...model.efforts],
          default: model.default,
        })),
      };

const harnessOf = (
  provider: Provider,
): Effect.Effect<AgentService, never, Scope.Scope> => {
  switch (provider) {
    case 'claude':
      return Effect.flatMap(makeClaude(), makeAgent) as Effect.Effect<
        AgentService,
        never,
        Scope.Scope
      >;
    case 'codex':
      return Effect.flatMap(
        makeCodex({ args: CODEX_ARGS }),
        makeAgent,
      ) as Effect.Effect<AgentService, never, Scope.Scope>;
    case 'opencode':
      return Effect.flatMap(
        makeOpenCode({ defaults: 'none' }),
        makeAgent,
      ) as Effect.Effect<AgentService, never, Scope.Scope>;
    case 'antigravity':
      return Effect.flatMap(makeAntigravity(), makeAgent) as Effect.Effect<
        AgentService,
        never,
        Scope.Scope
      >;
  }
};

interface Held {
  readonly agent: AgentService;
  readonly scope: Scope.Closeable;
  readonly key: string | null;
}

export const layer = Layer.effect(
  Agents,
  Effect.gen(function* () {
    const store = yield* Store;
    const secrets = yield* Secrets;
    const held = new Map<Provider, Held>();
    const lock = yield* Semaphore.make(1);
    yield* Effect.addFinalizer(() =>
      Effect.forEach([...held.values()], ({ scope }) =>
        Scope.close(scope, Exit.void),
      ),
    );
    const on = Effect.map(store.agentsOn, onOf).pipe(
      Effect.mapError(({ message }) => refused(message)),
    );
    const openRouterKey = secrets.get(OPENROUTER).pipe(
      Effect.map((value) => (value === null ? null : Redacted.value(value))),
      Effect.orElseSucceed(() => null),
    );
    const agent = (provider: Provider) =>
      lock.withPermits(1)(
        Effect.gen(function* () {
          const key = provider === 'opencode' ? yield* openRouterKey : null;
          const found = held.get(provider);
          if (found !== undefined && found.key === key) return found.agent;
          if (found !== undefined) {
            held.delete(provider);
            yield* Scope.close(found.scope, Exit.void);
          }
          if (provider === 'opencode') {
            if (key === null) delete process.env[OPENROUTER_ENV];
            else process.env[OPENROUTER_ENV] = key;
          }
          const scope = yield* Scope.make();
          const made = yield* harnessOf(provider).pipe(
            Scope.provide(scope),
            Effect.catchDefect((defect) =>
              Effect.andThen(
                Scope.close(scope, Exit.void),
                Effect.fail(
                  refused(
                    `${provider} could not be started: ${messageOf(defect)}`,
                  ),
                ),
              ),
            ),
          );
          held.set(provider, { agent: made, scope, key });
          return made;
        }),
      );
    const stateOf = (provider: Provider, turnedOn: ReadonlySet<string>) =>
      agent(provider).pipe(
        Effect.flatMap((made) => made.status),
        Effect.map(foundOf),
        Effect.timeoutOrElse({
          duration: STATUS_WITHIN,
          orElse: () => Effect.succeed(UNKNOWN),
        }),
        Effect.orElseSucceed(() => UNKNOWN),
        Effect.map((found): ProviderState => ({
          provider,
          on: turnedOn.has(provider),
          found,
        })),
      );
    return Agents.of({
      providers: Effect.flatMap(on, (turnedOn) =>
        Effect.forEach(PROVIDERS, (provider) => stateOf(provider, turnedOn), {
          concurrency: 'unbounded',
        }),
      ),
      setAgent: (provider, turnOn) =>
        Effect.gen(function* () {
          const now = yield* on;
          if (turnOn) now.add(provider);
          else now.delete(provider);
          yield* store
            .keepAgentsOn(PROVIDERS.filter((each) => now.has(each)))
            .pipe(Effect.mapError(({ message }) => refused(message)));
        }),
      models: Effect.gen(function* () {
        const turnedOn = yield* on;
        const kept = yield* store.models.pipe(
          Effect.mapError(({ message }) => refused(message)),
        );
        return choicesOf(kept, turnedOn);
      }),
      setModels: (models) =>
        Effect.gen(function* () {
          const turnedOn = yield* on;
          const off = offIn(models, turnedOn);
          if (off.length > 0)
            return yield* refused(
              `Turn ${off[0]!.provider} on before adding ${off[0]!.model}`,
            );
          const twice = twiceIn(models);
          if (twice.length > 0)
            return yield* refused(`${twice[0]!.model} is listed twice`);
          yield* store
            .keepModels(keptOf(models))
            .pipe(Effect.mapError(({ message }) => refused(message)));
        }),
      agent,
    });
  }),
);
