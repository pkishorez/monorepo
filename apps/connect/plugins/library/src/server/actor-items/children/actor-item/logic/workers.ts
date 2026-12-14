import { Cause, type Context, Effect, Schedule, Stream } from 'effect';
import type { SelfOf, WorkersOf } from '@kestack/kabuki/types';
import {
  type Row,
  Shelf,
  type ShelfFailed,
} from '../../../../services/shelf/contract/index.ts';
import { type ItemShape, stopping, wantsTrim } from './shared/index.ts';

type Self = SelfOf<typeof ItemShape>;

const BROKE = 'Something broke on this item. Try it again.';

const AGAIN = Schedule.min([
  Schedule.exponential('200 millis'),
  Schedule.spaced('10 seconds'),
]);

const untilDone = <A, R>(work: () => Effect.Effect<A, ShelfFailed, R>) =>
  Effect.suspend(work).pipe(
    Effect.catchCause((cause) =>
      Cause.hasInterruptsOnly(cause)
        ? Effect.interrupt
        : Effect.andThen(
            Effect.logWarning('An item could not be kept; trying again', cause),
            Effect.fail(cause),
          ),
    ),
    Effect.retry(AGAIN),
    Effect.orDie,
  );

const unless =
  (ended: Effect.Effect<unknown>) =>
  <A, E, R>(work: Effect.Effect<A, E, R>) =>
    work.pipe(
      Effect.catchCause((cause) =>
        Cause.hasInterruptsOnly(cause)
          ? Effect.interrupt
          : Effect.andThen(
              Effect.logError('Work on an item broke', cause),
              ended,
            ),
      ),
    );

const said = (
  self: Self,
  shelf: Context.Service.Shape<typeof Shelf>,
  fraction: number,
) =>
  Effect.gen(function* () {
    const { props } = yield* self.get;
    if (props.download === null) return;
    const { place, of } = props.download;
    yield* shelf.said(
      `Downloading ${place} of ${Math.max(of, place)} — ${Math.round(fraction * 100)}%`,
    );
  });

const sent = (self: Self) => (message: Parameters<Self['send']>[0]) =>
  Effect.asVoid(self.send(message));

export const workers: WorkersOf<typeof ItemShape> = {
  keep: {
    while: ({ state }) => state._tag !== 'Gone',
    run: (self) =>
      Effect.gen(function* () {
        const shelf = yield* Shelf;
        const { model } = yield* self.get;
        let kept: Row | null = model.write === 'none' ? model.row : null;
        let write: 'insert' | 'update' =
          model.write === 'insert' ? 'insert' : 'update';
        let forgotten = false;
        yield* Stream.runForEach(self.changes, ({ model: now, state }) => {
          if (forgotten) return Effect.void;
          if (state._tag === 'Removing')
            return Effect.gen(function* () {
              yield* untilDone(() => shelf.forget(now.row.id));
              forgotten = true;
              yield* self.send({ _tag: 'Forgotten' });
            });
          return now.row === kept
            ? Effect.void
            : Effect.gen(function* () {
                yield* untilDone(() => shelf.keep(now.row, write));
                kept = now.row;
                write = 'update';
              });
        });
      }),
  },
  share: {
    each: ({ model, state }) => {
      const [next] = model.asked;
      return next?._tag === 'Share' &&
        state._tag !== 'Arranging' &&
        state._tag !== 'Removing' &&
        state._tag !== 'Gone'
        ? [next.ticket]
        : [];
    },
    run: (self, ticket) =>
      Effect.gen(function* () {
        const { model } = yield* self.get;
        const asked = model.asked.find(
          (pending) => pending._tag === 'Share' && pending.ticket === ticket,
        );
        if (asked?._tag !== 'Share') return;
        const failed = yield* (yield* Shelf)
          .share(model.row.id, asked.notes)
          .pipe(
            Effect.as(null),
            Effect.catch(({ why }) => Effect.succeed(why)),
          );
        yield* self.send({ _tag: 'Shared', ticket, failed });
      }).pipe(unless(self.send({ _tag: 'Shared', ticket, failed: BROKE }))),
  },
  download: {
    while: ({ model, state, props }) =>
      props.download !== null &&
      model.row.kind === 'video' &&
      (state._tag === 'Queued' || state._tag === 'Downloading'),
    run: (self) =>
      Effect.gen(function* () {
        const send = sent(self);
        const shelf = yield* Shelf;
        const { model } = yield* self.get;
        let started = false;
        let done = 0;
        const say = (fraction: number) =>
          Effect.suspend(() => {
            started = true;
            done = fraction;
            return said(self, shelf, fraction);
          });
        const recounted = self.changes.pipe(
          Stream.map(({ props }) => props.download?.of ?? 0),
          Stream.changes,
          Stream.drop(1),
          Stream.runForEach(() =>
            started ? said(self, shelf, done) : Effect.void,
          ),
        );
        const fetched = shelf.fetch(model.row, {
          started: Effect.andThen(send({ _tag: 'DownloadStarted' }), say(0)),
          described: (change) => send({ _tag: 'Described', change }),
          progressed: (fraction) =>
            Effect.andThen(
              send({
                _tag: 'Progressed',
                progress: Math.floor(fraction * 100) / 100,
              }),
              say(fraction),
            ),
          downloaded: (done) => send({ _tag: 'Downloaded', ...done }),
          failed: (why) => send({ _tag: 'DownloadFailed', why }),
        });
        yield* Effect.raceFirst(
          fetched,
          Effect.andThen(recounted, Effect.never),
        );
      }).pipe(unless(self.send({ _tag: 'DownloadFailed', why: BROKE }))),
  },
  read: {
    while: ({ model, state, props }) =>
      props.read && model.row.kind === 'bookmark' && state._tag === 'Queued',
    run: (self) =>
      Effect.gen(function* () {
        const send = sent(self);
        const { model } = yield* self.get;
        yield* (yield* Shelf).read(model.row, {
          known: (change) => send({ _tag: 'Known', change }),
          ended: (change) => send({ _tag: 'ReadEnded', change }),
        });
      }).pipe(
        unless(
          self.send({
            _tag: 'ReadEnded',
            change: { state: 'ready', progress: 1 },
          }),
        ),
      ),
  },
};

export const ready: WorkersOf<typeof ItemShape, 'Ready'> = {
  start: {
    while: ({ model, props }) =>
      props.trim && wantsTrim(model.row) && !stopping(model.asked),
    run: (self) =>
      Effect.asVoid(
        self.send({ _tag: 'TrimStarted', trim: crypto.randomUUID() }),
      ),
  },
};

export const trimming: WorkersOf<typeof ItemShape, 'Trimming'> = {
  trim: {
    run: (self) =>
      Effect.gen(function* () {
        const send = sent(self);
        const { model, state } = yield* self.get;
        if (state._tag !== 'Trimming') return;
        const { trim } = state;
        yield* Effect.raceFirst(
          (yield* Shelf).trim(model.row, {
            stepped: (change) => send({ _tag: 'TrimStepped', trim, change }),
            ended: (change) => send({ _tag: 'TrimEnded', trim, change }),
          }),
          Effect.asVoid(self.until((held) => stopping(held.model.asked))),
        );
        yield* send({ _tag: 'TrimStopped', trim });
      }).pipe(
        unless(
          Effect.flatMap(self.get, ({ model, state }) =>
            state._tag !== 'Trimming'
              ? Effect.void
              : Effect.andThen(
                  model.row.edit === null
                    ? Effect.void
                    : self.send({
                        _tag: 'TrimEnded',
                        trim: state.trim,
                        change: {
                          edit: {
                            ...model.row.edit,
                            state: 'failed',
                            error: BROKE,
                          },
                        },
                      }),
                  self.send({ _tag: 'TrimStopped', trim: state.trim }),
                ),
          ),
        ),
      ),
  },
};

export const arranging: WorkersOf<typeof ItemShape, 'Arranging'> = {
  arrange: {
    each: ({ state }) => (state._tag === 'Arranging' ? [state.ticket] : []),
    run: (self, ticket) =>
      Effect.gen(function* () {
        const { model, state } = yield* self.get;
        if (state._tag !== 'Arranging' || state.ticket !== ticket) return;
        const row = yield* (yield* Shelf).arrange(model.row, state.asked);
        yield* self.send({ _tag: 'Arranged', ticket, row });
      }).pipe(
        unless(self.send({ _tag: 'ArrangeDropped', ticket, why: BROKE })),
      ),
  },
};
