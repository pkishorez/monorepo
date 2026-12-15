import { Effect, Layer, Schema } from 'effect';
import { Replica } from '@kestack/replica-toolkit';
import type { ReplicaResult, ReplicaStorage } from '@kestack/replica-toolkit';
import {
  Answer,
  Api,
  ConsentData,
  DeviceData,
  HomeData,
  LoginData,
  PageData,
} from './api/index.ts';
import type { Accounts, ApiError, PageName } from './api/index.ts';

export const PagesGroup = Replica.root();

export const PageFailure = Schema.TaggedUnion({
  Redirected: { to: Schema.String },
  Unreached: { offline: Schema.Boolean, message: Schema.String },
});
export type PageFailure = typeof PageFailure.Type;

const UNREADABLE: PageFailure = {
  _tag: 'Unreached',
  offline: false,
  message: "The server answered something this page can't read. Try again.",
};

const unreached = (error: ApiError): PageFailure => ({
  _tag: 'Unreached',
  offline: error.status === 0,
  message: error.message,
});

const pageRead = <Name extends PageName, A extends object>(
  name: Name,
  data: Schema.Codec<A, any, never, never>,
  persist: boolean,
) => {
  const answer = Schema.decodeUnknownEffect(Answer(data));
  return Replica.single(`page-${name}`, {
    group: PagesGroup,
    args: Schema.Struct({ asked: Schema.String }),
    schema: data,
    error: PageFailure,
    fetch: ({ asked }) =>
      Effect.gen(function* () {
        const raw = yield* Effect.mapError(
          Effect.flatMap(Api, (api) => api.page(name, asked)),
          unreached,
        );
        const read = yield* Effect.mapError(answer(raw), () => UNREADABLE);
        if (read._tag === 'Redirect')
          return yield* Effect.fail<PageFailure>({
            _tag: 'Redirected',
            to: read.to,
          });
        return read.data as A;
      }),
    persist,
  });
};

export const HomeRead = pageRead('home', HomeData, true);
export const LoginRead = pageRead('login', LoginData, false);
export const DeviceRead = pageRead('device', DeviceData, false);
export const ConsentRead = pageRead('consent', ConsentData, false);
export const ErrorRead = pageRead('error', PageData, false);

export const readsLayer = Layer.mergeAll(
  HomeRead.layer,
  LoginRead.layer,
  DeviceRead.layer,
  ConsentRead.layer,
  ErrorRead.layer,
);

export const pagesLayer = <E, R>(
  api: Layer.Layer<Api, E, R>,
  storage: Layer.Layer<ReplicaStorage>,
) => readsLayer.pipe(Layer.provideMerge(storage), Layer.provideMerge(api));

export type Read<D> = ReplicaResult<
  D,
  PageFailure | { readonly _tag: 'ReplicaSyncError'; readonly message: string }
>;

export const accountsKey = (accounts: Accounts) =>
  JSON.stringify([
    accounts.active,
    accounts.list.map(({ id }) => id).toSorted(),
  ]);
