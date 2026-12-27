import { Effect, Layer, Option, Stream } from 'effect';
import { WebUpdate } from '@kestack/plugin-web-update';
import { Page } from '../contract/index.ts';

const reload = Effect.sync(() => location.reload());

export const devicePageLayer = Layer.effect(Page)(
  Effect.map(WebUpdate, (web) => {
    const leave =
      web._tag === 'Unavailable'
        ? reload
        : Effect.flatMap(
            Stream.runHead(web.status),
            Option.match({
              onNone: () => reload,
              onSome: ({ _tag }) =>
                _tag === 'Downloaded'
                  ? Effect.catch(web.switchToNew, () => reload)
                  : reload,
            }),
          );
    return { reload: Effect.andThen(leave, Effect.never) };
  }),
).pipe(Layer.provide(WebUpdate.layer));
