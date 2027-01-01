import { Effect, Exit, Semaphore } from 'effect';
import type { Engine, Said } from '../contract/index.ts';
import { msOf, RATE, transaction } from './shared/index.ts';
import type { NoteNow, NoteState, Word } from './voice.ts';

const LONGEST = RATE * 25;
const ENOUGH = RATE * 0.2;
const LOOK_AGAIN = '100 millis';

interface Transcript {
  readonly frames: number;
  readonly words: ReadonlyArray<Word>;
}

interface Session {
  readonly start: number;
  readonly heard: number;
}

export interface Sounding {
  readonly frames: number;
  readonly state: NoteState;
}

export type Written = Pick<
  NoteNow,
  'words' | 'draft' | 'preparing' | 'problem'
>;

export const readTranscript = (id: string) =>
  Effect.tryPromise(
    async () =>
      ((await transaction('transcripts', (store) => store.get(id))) as
        | Transcript
        | undefined) ?? { frames: 0, words: [] },
  );

const saveTranscript = (id: string, transcript: Transcript) =>
  Effect.tryPromise(() =>
    transaction(
      'transcripts',
      (store) => store.put(transcript, id),
      'readwrite',
    ),
  );

const later = (words: Said['words'], frames: number): ReadonlyArray<Word> =>
  words.map(({ text, atMs, endMs }) => ({
    text,
    atMs: atMs + msOf(frames),
    endMs: endMs + msOf(frames),
  }));

const settledUpTo = (
  words: ReadonlyArray<Word>,
  before: number,
  to: number,
) => {
  const last = words.at(-1);
  return last === undefined
    ? before
    : Math.min(to, Math.round((last.endMs * RATE) / 1000));
};

const whyNot = (error: { readonly cause?: unknown }) =>
  error.cause instanceof Error
    ? error.cause.message
    : 'The words could not be written down.';

export const makeWriter = (engines: ReadonlyArray<Engine>) =>
  Effect.map(Semaphore.make(1), (oneAtATime) => {
    const write = (
      id: string,
      sounding: Effect.Effect<Sounding>,
      tell: (written: Partial<Written>) => Effect.Effect<void>,
    ): Effect.Effect<void> => {
      let turn = 0;
      const tellPreparing = Effect.suspend(() =>
        tell({ preparing: engines[turn]?.preparing() ?? null }),
      );
      const listen = Effect.gen(function* () {
        let transcript = yield* readTranscript(id);
        let session: Session | null = null;
        while (true) {
          const { frames, state } = yield* sounding;
          const isTalking = state === 'Recording';
          const isMissing = transcript.frames < frames;
          if (!isMissing && !isTalking && state !== 'Paused') return;
          const from: number = session?.heard ?? transcript.frames;
          const to = Math.min(frames, from + LONGEST);
          const isLast = !isTalking && to === frames;
          if (!isMissing || (!isLast && to - from < ENOUGH)) {
            yield* Effect.sleep(LOOK_AGAIN);
            continue;
          }
          const start: number = session?.start ?? from;
          const engine = engines[turn]!;
          const part = { id, from, to, isFirst: session === null, isLast };
          const heard = yield* Effect.exit(
            Effect.onInterrupt(
              Effect.tryPromise(() => engine.hear(part)),
              () => Effect.sync(engine.close),
            ),
          );
          if (Exit.isFailure(heard)) {
            engine.close();
            session = null;
            turn += 1;
            if (turn === engines.length) return yield* heard;
            continue;
          }
          const settled = later(heard.value.words, start);
          const reached = isLast
            ? to
            : settledUpTo(settled, transcript.frames, to);
          if (reached > transcript.frames || settled.length > 0) {
            transcript = {
              frames: reached,
              words: [...transcript.words, ...settled],
            };
            yield* saveTranscript(id, transcript);
          }
          session = isLast ? null : { start, heard: to };
          yield* tell({
            words: transcript.words,
            draft: later(heard.value.draft, start),
          });
        }
      });
      return Effect.raceFirst(
        listen,
        Effect.forever(Effect.andThen(tellPreparing, Effect.sleep(LOOK_AGAIN))),
      ).pipe(
        Effect.matchEffect({
          onSuccess: () => tell({ preparing: null }),
          onFailure: (error) =>
            tell({ draft: [], preparing: null, problem: whyNot(error) }),
        }),
        oneAtATime.withPermits(1),
      );
    };
    return write;
  });
