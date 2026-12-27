import { Effect } from 'effect';
import { HttpRouter, HttpServerResponse } from 'effect/http';
import { Scenarios } from '../../../services/scenarios/contract/index.js';
import { SCENARIOS_PATH } from '../contract/index.js';

export const scenarioRoutes = HttpRouter.use((router) =>
  Effect.gen(function* () {
    const scenarios = yield* Scenarios;
    yield* router.add(
      'GET',
      `${SCENARIOS_PATH}/:run/:file`,
      Effect.gen(function* () {
        const { run = '', file = '' } = yield* HttpRouter.params;
        return yield* HttpServerResponse.file(
          yield* scenarios.picture({ run, file }),
        );
      }).pipe(
        Effect.catch(({ message }) =>
          Effect.succeed(HttpServerResponse.text(message, { status: 404 })),
        ),
      ),
    );
  }),
);
