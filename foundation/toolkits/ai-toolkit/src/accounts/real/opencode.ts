import { Effect } from 'effect';
import { effortsOf, Failed, makeAgent } from '../../agent/index.ts';
import type { AgentService, StartInput } from '../../agent/index.ts';
import type {
  OpenCodeError,
  OpenCodeService,
} from '../../harness/opencode/contract/index.ts';
import type { AccountStatus } from '../contract/index.ts';

const MODELS_TRIES = 20;

const MODELS_LOOK_AGAIN = '250 millis';

const modelsIn = (
  service: OpenCodeService,
  provider: string,
  tries = MODELS_TRIES,
): ReturnType<OpenCodeService['accounts']['models']> =>
  Effect.flatMap(service.accounts.models(provider), (models) =>
    models.length > 0 || tries <= 1
      ? Effect.succeed(models)
      : Effect.andThen(
          Effect.sleep(MODELS_LOOK_AGAIN),
          modelsIn(service, provider, tries - 1),
        ),
  );

export const statusIn = (
  service: OpenCodeService,
  provider: string,
): Effect.Effect<AccountStatus, OpenCodeError> =>
  Effect.gen(function* () {
    const signedIn = yield* service.accounts.signedIn(provider);
    if (signedIn === null) return { _tag: 'SignedOut' };
    const models = yield* modelsIn(service, provider);
    return {
      _tag: 'Ready',
      ...signedIn,
      models: models.map(({ id, name, variants }, index) => ({
        id,
        name,
        efforts: effortsOf(variants),
        speeds: [],
        default: index === 0,
      })),
    };
  });

export const openIn = (service: OpenCodeService, provider: string) =>
  Effect.gen(function* () {
    const agent: AgentService = yield* makeAgent(service);
    const withOwnModel = <I extends StartInput>(input: I) =>
      Effect.gen(function* () {
        if (input.model?.id !== undefined) return input;
        const [first] = yield* modelsIn(service, provider).pipe(
          Effect.mapError(({ message }) => new Failed({ message })),
        );
        if (first === undefined)
          return yield* new Failed({
            message: 'This account has no models. Sign in to it again.',
          });
        return { ...input, model: { ...input.model, id: first.id } };
      });
    return {
      ...agent,
      start: (input) => Effect.flatMap(withOwnModel(input), agent.start),
      send: (input) => Effect.flatMap(withOwnModel(input), agent.send),
      fork: (input) => Effect.flatMap(withOwnModel(input), agent.fork),
      ask: (input) => Effect.flatMap(withOwnModel(input), agent.ask),
    } satisfies AgentService;
  });
