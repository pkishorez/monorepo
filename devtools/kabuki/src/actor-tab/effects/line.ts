import { Effect, Layer, Queue, Ref, Stream } from 'effect';
import type { AppRuntime } from '@kestack/kabuki/app/types';
import type { SelfOf } from '@kestack/kabuki/types';
import { PROTOCOL, TabRpcs, dialUrl } from '../../server/rpc/contract/index.ts';
import type { Refusal } from '../../server/rpc/contract/index.ts';
import type { TabShape } from '../shape.ts';
import { answerAt } from './answer.ts';

type Self = SelfOf<typeof TabShape>;

const pageNow = () => globalThis.location?.href ?? '';

const pagesShown = (app: AppRuntime) =>
  Stream.callback<string>(
    (queue) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          const tell = () => void Queue.offerUnsafe(queue, pageNow());
          const soon = () => void setTimeout(tell, 0);
          tell();
          globalThis.addEventListener?.('popstate', tell);
          const unsubscribe = app.subscribe(soon);
          return () => {
            unsubscribe();
            globalThis.removeEventListener?.('popstate', tell);
          };
        }),
        (stop) => Effect.sync(stop),
      ),
    { bufferSize: 1, strategy: 'sliding' },
  ).pipe(Stream.changes);

const tabAnswers = (
  self: Self,
  app: AppRuntime,
  refusal: Ref.Ref<Refusal | null>,
) =>
  TabRpcs.toLayer({
    held: ({ devtools }) =>
      Effect.asVoid(self.send({ _tag: 'Held', devtools: devtools ?? null })),
    page: () => pagesShown(app),
    ping: () => Effect.void,
    refused: ({ why }) => Ref.set(refusal, why),
  });

export const dialDevtools = (self: Self) =>
  Effect.gen(function* () {
    const { model, state } = yield* self.get;
    if (model.served === null) return;
    const { app, kind, isOnFakes, answers } = model.served;
    const refusal = yield* Ref.make<Refusal | null>(null);
    const opened = yield* answerAt(
      dialUrl(
        model.url,
        {
          name: model.name,
          url: pageNow(),
          app: app.name,
          kind,
          isOnFakes,
          environment: model.environment,
          takeOver:
            kind === 'Program' || (state._tag === 'Looking' && state.takeOver),
          protocol: PROTOCOL,
        },
        model.token ?? undefined,
      ),
      Layer.merge(answers, tabAnswers(self, app, refusal)),
    );
    const why = yield* Ref.get(refusal);
    yield* why === null
      ? self.send({ _tag: 'Closed', opened })
      : self.send({ _tag: 'Refused', why });
  }).pipe(
    Effect.catchDefect(() => self.send({ _tag: 'Closed', opened: false })),
    Effect.asVoid,
  );

export const backOff = (self: Self) =>
  Effect.gen(function* () {
    const { state } = yield* self.get;
    yield* Effect.sleep(state._tag === 'Unreachable' ? state.wait : 0);
    yield* self.send({ _tag: 'Waited' });
  });
