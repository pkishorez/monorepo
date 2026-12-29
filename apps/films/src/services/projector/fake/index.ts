import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { Projector, ProjectorBroken } from '../contract/index.ts';

const State = Schema.Struct({
  drawsPages: Schema.Boolean,
  works: Schema.Boolean,
  held: Schema.Boolean,
  film: Schema.NullOr(Schema.String),
  t: Schema.Number,
  playing: Schema.Boolean,
});

type State = typeof State.Type;

const FILM_WITH_A_PAGE = 'web-page';

const BROKEN = 'This browser gives no WebGL';

const change = (to: Partial<State>, description: string) =>
  Fake.control(State, Schema.Struct({}).annotate({ description }), (_, state) =>
    SubscriptionRef.update(state, (now) => ({ ...now, ...to })),
  );

export const projector = Fake.make({
  name: 'projector',
  state: State,
  initial: {
    drawsPages: false,
    works: true,
    held: false,
    film: null,
    t: 0,
    playing: false,
  },
  controls: {
    DrawPages: change(
      { drawsPages: true },
      'Makes this browser one that can draw a web page in a film.',
    ),
    Break: change(
      { works: false },
      'Takes the browser’s 3D drawing away, so no film opens.',
    ),
    Mend: change({ works: true }, 'Gives the browser its 3D drawing back.'),
    HoldFilms: change(
      { held: true },
      'Keeps every film waiting to open, until they are let go.',
    ),
    LetFilmsGo: change(
      { held: false },
      'Opens the film held, and each new one at once.',
    ),
    PassSeconds: Fake.control(
      State,
      Schema.Struct({
        seconds: Schema.Number.annotate({ examples: [2] }),
      }).annotate({
        description: 'Lets the film run on by some seconds, if it plays.',
      }),
      ({ seconds }, state) =>
        SubscriptionRef.update(state, (now) =>
          now.playing ? { ...now, t: now.t + seconds } : now,
        ),
    ),
    ReachEnd: change({ playing: false }, 'Stops the film, as at its end.'),
  },
  layer: (state) =>
    Layer.succeed(Projector)({
      canPlay: (film) =>
        Effect.map(
          SubscriptionRef.get(state),
          ({ drawsPages }) => drawsPages || film !== FILM_WITH_A_PAGE,
        ),
      show: (film, into) =>
        Stream.unwrap(
          Effect.gen(function* () {
            const { works } = yield* Fake.until(state, ({ held }) => !held);
            if (!works) return yield* new ProjectorBroken({ message: BROKEN });
            yield* Effect.acquireRelease(
              Effect.gen(function* () {
                into.textContent = `${film} plays here`;
                yield* SubscriptionRef.update(state, (now) => ({
                  ...now,
                  film,
                  t: 0,
                  playing: false,
                }));
              }),
              () =>
                Effect.sync(() => {
                  into.textContent = '';
                }),
            );
            return SubscriptionRef.changes(state).pipe(
              Stream.map(({ t, playing }) => ({ t, playing })),
            );
          }),
        ),
      play: Effect.gen(function* () {
        const { works } = yield* SubscriptionRef.get(state);
        if (!works) return yield* new ProjectorBroken({ message: BROKEN });
        yield* SubscriptionRef.update(state, (now) => ({
          ...now,
          playing: true,
        }));
      }),
      pause: SubscriptionRef.update(state, (now) => ({
        ...now,
        playing: false,
      })),
      seek: (t) => SubscriptionRef.update(state, (now) => ({ ...now, t })),
    }),
});
