import {
  Duration,
  Effect,
  Exit,
  Layer,
  Option,
  Redacted,
  Ref,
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
} from '@kestack/connect-plugin-contract/shared';
import { Secrets } from '../../secrets/contract/index.js';
import { AgentsRefused } from '@kestack/connect-cloud-contract/agent';
import { Agents, type SettingsAnswers } from '../contract/index.js';
import { choicesOf, openRouterConfig, PROVIDERS } from './setup.js';

const STATUS_WITHIN = Duration.seconds(20);

const ENDS_WITH_ITS_TURN = { linger: Duration.zero };

export const OPENROUTER = 'openrouter';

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
  openRouterKey: string | null,
  antigravityHome: string,
): Effect.Effect<AgentService, never, Scope.Scope> => {
  switch (provider) {
    case 'claude':
      return Effect.flatMap(
        makeClaude(ENDS_WITH_ITS_TURN),
        makeAgent,
      ) as Effect.Effect<AgentService, never, Scope.Scope>;
    case 'codex':
      return Effect.flatMap(
        makeCodex({ ...ENDS_WITH_ITS_TURN, args: CODEX_ARGS }),
        makeAgent,
      ) as Effect.Effect<AgentService, never, Scope.Scope>;
    case 'opencode':
      return Effect.flatMap(
        makeOpenCode({
          ...ENDS_WITH_ITS_TURN,
          defaults: 'none',
          ...(openRouterKey === null
            ? {}
            : {
                host: { config: { content: openRouterConfig(openRouterKey) } },
              }),
        }),
        makeAgent,
      ) as Effect.Effect<AgentService, never, Scope.Scope>;
    case 'antigravity':
      return Effect.flatMap(
        makeAntigravity({ ...ENDS_WITH_ITS_TURN, home: antigravityHome }),
        makeAgent,
      ) as Effect.Effect<AgentService, never, Scope.Scope>;
  }
};

interface Held {
  readonly agent: AgentService;
  readonly scope: Scope.Closeable;
  readonly key: string | null;
}

export const layer = (options: AgentsOptions) =>
  Layer.effect(
    Agents,
    Effect.gen(function* () {
      const secrets = yield* Secrets;
      const answering = yield* Ref.make(Option.none<SettingsAnswers>());
      const held = new Map<Provider, Held>();
      const lock = yield* Semaphore.make(1);
      yield* Effect.addFinalizer(() =>
        Effect.forEach([...held.values()], ({ scope }) =>
          Scope.close(scope, Exit.void),
        ),
      );
      const answers = Effect.flatMap(
        Ref.get(answering),
        Option.match({
          onNone: () =>
            Effect.fail(refused('The Agents settings are not loaded yet')),
          onSome: Effect.succeed,
        }),
      );
      const settings = Effect.flatMap(answers, (given) => given.settings);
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
            const scope = yield* Scope.make();
            const made = yield* harnessOf(
              provider,
              key,
              options.antigravityHome,
            ).pipe(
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
      const stateOf = (provider: Provider, turnedOn: ReadonlyArray<Provider>) =>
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
            on: turnedOn.includes(provider),
            found,
          })),
        );
      return Agents.of({
        providers: Effect.flatMap(settings, ({ on }) =>
          Effect.forEach(PROVIDERS, (provider) => stateOf(provider, on), {
            concurrency: 'unbounded',
          }),
        ),
        setAgent: (provider, turnOn) =>
          Effect.flatMap(answers, (given) => given.setAgent(provider, turnOn)),
        models: Effect.map(settings, choicesOf),
        setModels: (models) =>
          Effect.flatMap(answers, (given) => given.setModels(models)),
        agent,
        answer: (given) =>
          Effect.acquireRelease(Ref.set(answering, Option.some(given)), () =>
            Ref.set(answering, Option.none()),
          ),
      });
    }),
  );

export interface AgentsOptions {
  readonly antigravityHome: string;
}
