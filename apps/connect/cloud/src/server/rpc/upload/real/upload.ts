import { Effect } from 'effect';
import { Authz } from '@kestack/auth-toolkit';
import { NotYours, UploadApi } from '@kestack/connect-protocol/package';
import { Collection } from '../../../services/collection/contract/index.js';

export const uploadHandlers = UploadApi.toLayer({
  Upload: ({ files, force }) =>
    Effect.gen(function* () {
      const principal = yield* Authz.User;
      return yield* (yield* Collection).upload(principal, { files, force });
    }),
  Yours: () =>
    Effect.gen(function* () {
      const principal = yield* Authz.User;
      return yield* (yield* Collection).yours(principal);
    }),
  Delete: ({ plugin }) =>
    Effect.gen(function* () {
      const principal = yield* Authz.User;
      yield* (yield* Collection)
        .remove(principal, plugin)
        .pipe(Effect.mapError(() => new NotYours({ plugin })));
    }),
});
