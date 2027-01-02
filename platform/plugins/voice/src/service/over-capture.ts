import {
  Clock,
  Effect,
  Fiber,
  Semaphore,
  Stream,
  SubscriptionRef,
} from 'effect';
import type { Schema, Scope } from 'effect';
import type {
  Capture,
  CaptureStatus,
  Engine,
  Reason,
} from '../contract/index.ts';
import { loudest, msOf, peakSize, RATE, transaction } from './shared/index.ts';
import {
  VoiceError,
  type Mark,
  type Note,
  type NoteNow,
  type NoteState,
  type VoiceService,
} from './voice.ts';
import { wav } from './wav.ts';
import { makeWriter, readTranscript, type Written } from './writer.ts';

const LOOK_EVERY = '80 millis';
const LISTEN_EVERY = '20 millis';
const OPENS_WITHIN = '8 seconds';
const ANSWERED_WITHIN = '20 seconds';
const LETS_GO_WITHIN = '2 seconds';
const NOT_STARTED = 'The microphone did not start.';
const NO_ANSWER = 'The recorder did not answer.';
const READ_AT_ONCE = RATE * 15;
const SILENCE: NoteNow['wave'] = { from: 0, peaks: [] };
const REASONS: ReadonlyArray<Reason> = ['Refused', 'Busy', 'Failed'];

interface Kept {
  readonly id: string;
  readonly owner: string;
  readonly created: number;
  readonly frames: number;
  readonly state: NoteState;
  readonly marks: ReadonlyArray<Mark>;
}

interface Shown {
  readonly now: NoteNow;
  readonly isOver: boolean;
}

interface Live {
  kept: Kept;
  readonly shown: SubscriptionRef.SubscriptionRef<Shown>;
  readonly note: Note;
  following?: Fiber.Fiber<void>;
}

const isActive = ({ state }: { readonly state: NoteState }) =>
  state === 'Recording' || state === 'Paused';

const voiceError = (error: unknown) => {
  const { code, message } = (error ?? {}) as {
    readonly code?: unknown;
    readonly message?: unknown;
  };
  return new VoiceError({
    reason: REASONS.find((reason) => reason === code) ?? 'Failed',
    why: typeof message === 'string' && message !== '' ? message : NO_ANSWER,
  });
};

const failed = (why: string) => new VoiceError({ reason: 'Failed', why });
const busy = (why: string) => new VoiceError({ reason: 'Busy', why });

const asked = <A>(run: () => Promise<A>) =>
  Effect.tryPromise({ try: run, catch: voiceError });

const save = (kept: Kept) =>
  asked(() =>
    transaction('notes', (store) => store.put(kept, kept.id), 'readwrite'),
  );

const read = (id: string) =>
  asked(
    () =>
      transaction('notes', (store) => store.get(id)) as Promise<
        Kept | undefined
      >,
  );

const readAll = asked(
  () => transaction('notes', (store) => store.getAll()) as Promise<Kept[]>,
);

const within = (
  duration:
    | typeof OPENS_WITHIN
    | typeof ANSWERED_WITHIN
    | typeof LETS_GO_WITHIN,
  why = NOT_STARTED,
) =>
  Effect.timeoutOrElse({
    duration,
    orElse: () => Effect.fail(failed(why)),
  });

const answered = <A>(run: () => Promise<A>) =>
  within(LETS_GO_WITHIN, NO_ANSWER)(asked(run));

const forget = (store: 'notes' | 'transcripts', id: string) =>
  asked(() => transaction(store, (kept) => kept.delete(id), 'readwrite'));

const shownOf = (kept: Kept) =>
  Effect.gen(function* () {
    const { words } = yield* Effect.mapError(readTranscript(kept.id), (error) =>
      voiceError(error.cause),
    );
    return yield* SubscriptionRef.make<Shown>({
      now: {
        state: kept.state,
        ms: msOf(kept.frames),
        wave: SILENCE,
        words,
        draft: [],
        preparing: null,
        problem: null,
      },
      isOver: false,
    });
  });

const changesOf = (shown: SubscriptionRef.SubscriptionRef<Shown>) =>
  SubscriptionRef.changes(shown).pipe(
    Stream.takeUntil(({ isOver }) => isOver),
    Stream.map(({ now }) => now),
  );

const tellOn =
  (shown: SubscriptionRef.SubscriptionRef<Shown>) =>
  (written: Partial<Written>) =>
    Effect.flatMap(SubscriptionRef.get(shown), ({ now }) =>
      Object.entries(written).every(
        ([name, value]) => now[name as keyof Written] === value,
      )
        ? Effect.void
        : SubscriptionRef.update(shown, (all) => ({
            ...all,
            now: { ...all.now, ...written },
          })),
    );

const end = (shown: SubscriptionRef.SubscriptionRef<Shown>) =>
  SubscriptionRef.update(shown, (all) => ({ ...all, isOver: true }));

export const voiceOverCapture = (
  capture: Capture,
  engines: ReadonlyArray<Engine>,
): Effect.Effect<VoiceService, never, Scope.Scope> =>
  Effect.gen(function* () {
    const layerScope = yield* Effect.scope;
    const turn = yield* Semaphore.make(1);
    const inTurn = turn.withPermits(1);
    const write = yield* makeWriter(engines);
    let live: Live | undefined;

    yield* Effect.addFinalizer(() =>
      Effect.sync(() => {
        for (const engine of engines) engine.close();
      }),
    );

    const take = (one: Live, status: CaptureStatus, isStopping: boolean) =>
      Effect.gen(function* () {
        const { frames, wave } = status;
        const state: NoteState =
          status.state === 'Recording' || status.state === 'Paused'
            ? status.state
            : isStopping
              ? 'Stopped'
              : 'Interrupted';
        const before = one.kept;
        if (before.state === state && before.frames === frames) return;
        one.kept = { ...before, frames, state };
        const show = SubscriptionRef.update(one.shown, (all) => ({
          ...all,
          now: { ...all.now, state, ms: msOf(frames), wave },
        }));
        yield* before.state === state
          ? show
          : Effect.ensuring(save(one.kept), show);
      });

    const look = (one: Live, isStopping = false) =>
      Effect.suspend(() =>
        isActive(one.kept)
          ? Effect.flatMap(
              answered(() => capture.status({ id: one.kept.id })),
              (status) => take(one, status, isStopping),
            )
          : Effect.void,
      );

    const stillActive = (one: Live) =>
      Effect.suspend(() =>
        isActive(one.kept)
          ? Effect.void
          : Effect.fail(failed('This recording has ended.')),
      );

    const inTalk = (one: Live) =>
      Effect.gen(function* () {
        yield* look(one);
        yield* stillActive(one);
        if (one.kept.state !== 'Recording')
          return yield* failed('The recording is paused.');
        return msOf(one.kept.frames);
      });

    const keepMark = (one: Live, mark: Mark) =>
      Effect.gen(function* () {
        const marks = [...one.kept.marks, mark].toSorted(
          (a, b) => a.atMs - b.atMs,
        );
        yield* save({ ...one.kept, marks });
        one.kept = { ...one.kept, marks };
        return mark;
      });

    const beginMark = (one: Live): Note['beginMark'] =>
      Effect.map(inTurn(inTalk(one)), (atMs) => {
        const id = crypto.randomUUID();
        return {
          point: (label: string, metadata: Schema.Json) =>
            inTurn(
              Effect.andThen(
                inTalk(one),
                keepMark(one, { id, atMs, label, metadata }),
              ),
            ),
          end: (label: string, metadata: Schema.Json) =>
            inTurn(
              Effect.flatMap(inTalk(one), (endMs) =>
                keepMark(one, { id, atMs, endMs, label, metadata }),
              ),
            ),
        };
      });

    const command = (one: Live, run: () => Promise<void>) =>
      inTurn(
        stillActive(one).pipe(
          Effect.andThen(answered(run)),
          Effect.andThen(look(one)),
        ),
      );

    const stop = (one: Live) =>
      inTurn(
        Effect.suspend(() =>
          isActive(one.kept)
            ? Effect.andThen(
                answered(() => capture.stop()),
                look(one, true),
              )
            : Effect.void,
        ),
      );

    const follow = (one: Live) =>
      Effect.gen(function* () {
        const watching = Effect.gen(function* () {
          while (isActive(one.kept)) {
            yield* Effect.sleep(LOOK_EVERY);
            yield* Effect.ignore(inTurn(look(one)));
          }
        });
        const writing = write(
          one.kept.id,
          Effect.sync(() => one.kept),
          tellOn(one.shown),
        );
        one.following = yield* Effect.all([watching, writing], {
          concurrency: 2,
          discard: true,
        }).pipe(Effect.ensuring(end(one.shown)), Effect.forkIn(layerScope));
      });

    const follower = (kept: Kept) =>
      Effect.map(shownOf(kept), (shown): Live => {
        const one: Live = {
          kept,
          shown,
          note: {
            id: kept.id,
            changes: changesOf(shown),
            pause: Effect.suspend(() => command(one, () => capture.pause())),
            resume: Effect.suspend(() => command(one, () => capture.resume())),
            stop: Effect.suspend(() => stop(one)),
            beginMark: Effect.suspend(() => beginMark(one)),
          },
        };
        return one;
      });

    const recover = Effect.gen(function* () {
      for (const kept of yield* readAll) {
        if (!isActive(kept) || kept.id === live?.kept.id) continue;
        const status = yield* asked(() => capture.status({ id: kept.id }));
        if (status.state === 'Elsewhere') continue;
        if (status.state === 'Stopped') {
          yield* save({ ...kept, frames: status.frames, state: 'Interrupted' });
          continue;
        }
        const one = yield* follower(kept);
        yield* take(one, status, false);
        live = one;
        yield* follow(one);
      }
    });

    const firstSound = (id: string) =>
      Effect.gen(function* () {
        while (true) {
          const { frames, state } = yield* asked(() => capture.status({ id }));
          if (frames > 0) return;
          if (state === 'Stopped') return yield* failed(NOT_STARTED);
          if (state === 'Paused')
            yield* Effect.ignore(asked(() => capture.resume()));
          yield* Effect.sleep(LISTEN_EVERY);
        }
      });

    const stopAndRemove = async (id: string) => {
      await capture.stop().catch(() => {});
      await capture.remove({ id });
    };

    const removeLateStart = async (id: string) => {
      const { state } = await capture.status({ id });
      await (state === 'Recording' || state === 'Paused'
        ? stopAndRemove(id)
        : capture.remove({ id }));
    };

    const open = (id: string) =>
      Effect.gen(function* () {
        const isAllowed = yield* Effect.promise(() => capture.isAllowed());
        let isStarted = false;
        const starting = capture.start({ id }).then(() => {
          isStarted = true;
        });
        const letGo = Effect.suspend(() => {
          if (!isStarted)
            void starting.then(() => removeLateStart(id)).catch(() => {});
          return Effect.ignore(
            within(LETS_GO_WITHIN)(asked(() => stopAndRemove(id))),
          );
        });
        yield* asked(() => starting).pipe(
          within(isAllowed ? OPENS_WITHIN : ANSWERED_WITHIN),
          Effect.andThen(within(OPENS_WITHIN)(firstSound(id))),
          Effect.onError(() => letGo),
        );
      });

    const begin = (
      {
        owner,
        id = crypto.randomUUID(),
      }: Parameters<VoiceService['record']>[0],
      untilCancelled: <A, E, R>(
        opening: Effect.Effect<A, E, R>,
      ) => Effect.Effect<A, E, R>,
    ) =>
      Effect.scoped(
        Effect.gen(function* () {
          yield* untilCancelled(within(OPENS_WITHIN)(turn.takeScoped(1)));
          yield* untilCancelled(within(OPENS_WITHIN)(recover));
          if (live && isActive(live.kept))
            return yield* busy('Something else is being recorded.');
          const kept: Kept = {
            id,
            owner,
            created: yield* Clock.currentTimeMillis,
            frames: 0,
            state: 'Recording',
            marks: [],
          };
          const one = yield* follower(kept);
          yield* save(kept);
          yield* untilCancelled(open(id)).pipe(
            Effect.onError(() => Effect.ignore(forget('notes', id))),
          );
          live = one;
          yield* Effect.ignore(look(one));
          yield* follow(one);
          return one.note;
        }),
      );

    const discard = (id: string) =>
      Effect.gen(function* () {
        if (live?.kept.id === id) {
          if (live.following) yield* Fiber.interrupt(live.following);
          live = undefined;
        }
        yield* asked(() => capture.remove({ id }));
        yield* forget('transcripts', id);
        yield* forget('notes', id);
      });

    const keepOnly = (owners: ReadonlyArray<string>) =>
      Effect.gen(function* () {
        for (const kept of yield* readAll) {
          if (owners.includes(kept.owner)) continue;
          if (isActive(kept)) {
            const { state } = yield* asked(() =>
              capture.status({ id: kept.id }),
            );
            if (state === 'Elsewhere') continue;
            if (state !== 'Stopped') yield* asked(() => capture.stop());
          }
          yield* discard(kept.id);
        }
      });

    const ended = (id: string) =>
      Effect.flatMap(read(id), (kept) =>
        kept === undefined
          ? Effect.fail(failed('There is no such recording.'))
          : isActive(kept)
            ? Effect.fail(busy('Stop the recording first.'))
            : Effect.succeed(kept),
      );

    const sound = ({ id, frames }: Kept) =>
      asked(async () => {
        const size = peakSize(frames);
        const step = Math.floor(READ_AT_ONCE / size) * size;
        const parts: Int16Array<ArrayBuffer>[] = [];
        const peaks: number[] = [];
        for (let start = 0; start < frames; start += step) {
          const length = Math.min(step, frames - start);
          const part = await capture.read({ id, start, length });
          peaks.push(...loudest(part, size));
          parts.push(part);
        }
        return { url: URL.createObjectURL(wav(parts, frames)), peaks };
      });

    const writeAgain = (id: string) =>
      Effect.gen(function* () {
        if (live?.kept.id === id) {
          const { isOver } = yield* SubscriptionRef.get(live.shown);
          if (!isOver) return changesOf(live.shown);
        }
        const kept = yield* ended(id);
        const shown = yield* shownOf(kept);
        yield* write(id, Effect.succeed(kept), tellOn(shown)).pipe(
          Effect.ensuring(end(shown)),
          Effect.forkScoped,
        );
        return changesOf(shown);
      }).pipe(Effect.orElseSucceed(() => Stream.empty));

    return {
      support: Stream.succeed({ _tag: 'Available' }),
      warm: Effect.promise(async () => {
        for (const engine of engines) {
          const isWarm = await engine.warm().then(
            () => true,
            () => false,
          );
          if (isWarm) return;
        }
      }),
      record: (to) =>
        Effect.uninterruptibleMask((untilCancelled) =>
          Effect.acquireRelease(begin(to, untilCancelled), (note) =>
            Effect.ignore(note.stop),
          ),
        ),
      current: inTurn(
        Effect.andThen(
          Effect.ignore(recover),
          Effect.sync(() => (live && isActive(live.kept) ? live.note : null)),
        ),
      ),
      notes: {
        list: inTurn(
          Effect.gen(function* () {
            yield* recover;
            const all = (yield* readAll).map((kept) =>
              kept.id === live?.kept.id ? live.kept : kept,
            );
            return all
              .toSorted((a, b) => b.created - a.created)
              .map(({ id, owner, created, frames, state, marks }) => ({
                id,
                owner,
                created,
                ms: msOf(frames),
                state,
                marks,
              }));
          }),
        ),
        playback: (id) => Effect.flatMap(ended(id), sound),
        write: (id) => Stream.unwrap(writeAgain(id)),
        remove: (id) => inTurn(Effect.andThen(ended(id), discard(id))),
        keepOnly: (owners) => inTurn(keepOnly(owners)),
      },
    } satisfies VoiceService;
  });
