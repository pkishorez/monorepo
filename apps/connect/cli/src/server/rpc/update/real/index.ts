import { Effect } from 'effect';
import { UpdateApi, UpdateFailed } from '../contract/index.js';
import { Live } from '../../../../services/live/contract/index.js';

const SWITCHED_WITHIN = '2 minutes';

const failed = (why: string) => new UpdateFailed({ why });

export const updateHandlers = UpdateApi.toLayer(
  Effect.gen(function* () {
    const live = yield* Live;
    return {
      Update: ({ restart }) =>
        Effect.gen(function* () {
          const cli = yield* Effect.mapError(live.cli, ({ why }) =>
            failed(why),
          );
          const { switched, held } = yield* cli.plugins.operations
            .update()
            .pipe(
              Effect.timeoutOrElse({
                duration: SWITCHED_WITHIN,
                orElse: () =>
                  Effect.fail(
                    failed(
                      `The apps did not all switch within ${SWITCHED_WITHIN}.`,
                    ),
                  ),
              }),
              Effect.catchTag('Stopped', () =>
                Effect.fail(failed('This Computer stopped its apps.')),
              ),
            );
          if (restart)
            yield* Effect.sync(() => cli.send({ _tag: 'UpdateAsked' }));
          return { switched, held, restarts: restart };
        }),
    };
  }),
);
