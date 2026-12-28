import { Effect } from 'effect';
import { HttpServerRequest, HttpServerResponse } from 'effect/http';

export const answeredBy = (answer: (request: Request) => Promise<Response>) =>
  Effect.gen(function* () {
    const request = yield* HttpServerRequest.HttpServerRequest;
    const asked = yield* Effect.orDie(HttpServerRequest.toWeb(request));
    return HttpServerResponse.fromWeb(
      yield* Effect.promise(() => answer(asked)),
    );
  });
