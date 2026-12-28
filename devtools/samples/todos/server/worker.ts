import * as Cloudflare from '@alchemy.run/cloudflare';
import { Effect } from 'effect';
import { HttpServerRequest } from 'effect/http';
import { backend } from '@kestack/web-platform/app/alchemy';
import { localWorker } from '../../shared/local-worker.ts';
import { TodosObject, todosObjectLayer } from './todos-object.ts';

export default class TodosWorker extends Cloudflare.Worker<TodosWorker>()(
  'Worker',
  { ...localWorker, ...backend({ dev: true }), main: import.meta.filename },
  Effect.gen(function* () {
    const objects = yield* TodosObject;
    return {
      fetch: Effect.flatMap(HttpServerRequest.HttpServerRequest, (request) =>
        objects.getByName('everyone').fetch(request),
      ),
    };
  }).pipe(Effect.provide(todosObjectLayer)),
) {}
