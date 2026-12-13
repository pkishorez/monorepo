import { Cause, type Context, Effect, Stream } from 'effect';
import type { SelfOf, WorkersOf } from '@kestack/kabuki/types';
import { type Row, Shelf } from '../../../../services/shelf/contract/index.ts';
import { type ItemShape, wantsTrim } from './shared/index.ts';

type Self = SelfOf<typeof ItemShape>;

const BROKE = 'Something broke on this item. Try it again.';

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
    while: ({ state }) => state._tag !== 'Removing' && state._tag !== 'Gone',
    run: (self) =>
      Effect.gen(function* () {
        const shelf = yield* Shelf;
        const { model } = yield* self.get;
        let kept: Row | null = model.write === 'none' ? model.row : null;
        let write: 'insert' | 'update' =
          model.write === 'insert' ? 'insert' : 'update';
        yield* Stream.runForEach(self.changes, ({ model: now }) =>
          now.row === kept
            ? Effect.void
            : Effect.gen(function* () {
                yield* shelf.keep(now.row, write);
                kept = now.row;
                write = 'update';
              }),
        );
      }),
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
    while: ({ model, props }) => props.trim && wantsTrim(model.row),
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
        yield* (yield* Shelf).trim(model.row, {
          stepped: (change) => send({ _tag: 'TrimStepped', trim, change }),
          ended: (change) => send({ _tag: 'TrimEnded', trim, change }),
        });
      }).pipe(
        unless(
          Effect.flatMap(self.get, ({ model, state }) =>
            state._tag !== 'Trimming' || model.row.edit === null
              ? Effect.void
              : self.send({
                  _tag: 'TrimEnded',
                  trim: state.trim,
                  change: {
                    edit: { ...model.row.edit, state: 'failed', error: BROKE },
                  },
                }),
          ),
        ),
      ),
  },
};

export const removing: WorkersOf<typeof ItemShape, 'Removing'> = {
  forget: {
    run: (self) =>
      Effect.gen(function* () {
        const { model } = yield* self.get;
        yield* (yield* Shelf).forget(model.row.id);
        yield* self.send({ _tag: 'Forgotten' });
      }).pipe(unless(self.send({ _tag: 'Forgotten' }))),
  },
};
