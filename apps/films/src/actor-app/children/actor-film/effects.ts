import { Cause, Effect, Schema, Stream } from 'effect';
import { Command } from '@kestack/kabuki';
import type { SelfOf } from '@kestack/kabuki/types';
import { Projector } from '../../../services/projector/contract/index.ts';
import type { FilmShape } from './shape.ts';
import { screenElement } from './shared/index.ts';

const elementNamed = (name: string) =>
  Effect.callback<HTMLElement>((resume) => {
    const now = document.getElementById(name);
    if (now !== null) return resume(Effect.succeed(now));
    const watch = new MutationObserver(() => {
      const found = document.getElementById(name);
      if (found === null) return;
      watch.disconnect();
      resume(Effect.succeed(found));
    });
    watch.observe(document.body, { childList: true, subtree: true });
    return Effect.sync(() => watch.disconnect());
  });

export const checkBrowser = (self: SelfOf<typeof FilmShape>) =>
  Effect.gen(function* () {
    const { model } = yield* self.get;
    const canPlay = yield* (yield* Projector).canPlay(model.film);
    yield* self.send({ _tag: 'Checked', canPlay });
  });

export const showFilm = (self: SelfOf<typeof FilmShape>) =>
  Effect.gen(function* () {
    const { model } = yield* self.get;
    const into = yield* elementNamed(screenElement(model.film));
    yield* Stream.runForEach(
      (yield* Projector).show(model.film, into),
      ({ t, playing }) => self.send({ _tag: 'Moved', t, playing }),
    );
  }).pipe(
    Effect.catch(({ message }) => self.send({ _tag: 'Broke', why: message })),
    Effect.catchDefect((defect) =>
      self.send({ _tag: 'Broke', why: Cause.pretty(Cause.die(defect)) }),
    ),
  );

export const play = Command.make('play', {
  run: () =>
    Effect.flatMap(Projector, (projector) => projector.play).pipe(
      Effect.match({
        onSuccess: () => ({ _tag: 'Told' }) as const,
        onFailure: ({ message }) => ({ _tag: 'Broke', why: message }) as const,
      }),
    ),
});

export const pause = Command.make('pause', {
  run: () =>
    Effect.flatMap(Projector, (projector) => projector.pause).pipe(
      Effect.as({ _tag: 'Told' } as const),
    ),
});

export const seek = Command.make('seek', {
  args: Schema.Struct({ t: Schema.Number }),
  run: ({ t }) =>
    Effect.flatMap(Projector, (projector) => projector.seek(t)).pipe(
      Effect.as({ _tag: 'Told' } as const),
    ),
});
