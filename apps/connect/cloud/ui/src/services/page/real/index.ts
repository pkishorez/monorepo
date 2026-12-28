import { Effect, Layer, Option, Stream } from 'effect';
import { WebUpdate } from '@kestack/plugin-web-update';
import { Page } from '../contract/index.ts';

const reload = Effect.sync(() => location.reload());

export const devicePageLayer = Layer.effect(Page)(
  Effect.gen(function* () {
    const web = yield* WebUpdate;
    if (web._tag === 'Unavailable')
      return { reload: Effect.andThen(reload, Effect.never) };

    const switchIfDownloaded = Effect.flatMap(
      Stream.runHead(web.status),
      Option.match({
        onNone: () => Effect.succeed(false),
        onSome: ({ _tag }) =>
          _tag === 'Downloaded'
            ? Effect.match(web.switchToNew, {
                onSuccess: () => true,
                onFailure: () => false,
              })
            : Effect.succeed(false),
      }),
    );
    yield* Effect.forkScoped(switchIfDownloaded);

    return {
      reload: switchIfDownloaded.pipe(
        Effect.flatMap((switches) => (switches ? Effect.void : reload)),
        Effect.andThen(Effect.never),
      ),
    };
  }),
).pipe(Layer.provide(WebUpdate.layer));
