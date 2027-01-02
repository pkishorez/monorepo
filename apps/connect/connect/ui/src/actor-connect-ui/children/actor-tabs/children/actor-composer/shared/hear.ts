import { Effect, Equal, Option, Stream } from 'effect';
import type { NoteNow, Word } from '@kestack/plugin-voice';
import { Microphone } from '../../../../../capabilities/microphone/contract/index.ts';
import type { Recording } from '../../../../../capabilities/microphone/contract/index.ts';
import type { Talk } from '../../../../../shared/index.ts';

interface Said {
  readonly words: ReadonlyArray<Word>;
  readonly draft: ReadonlyArray<Word>;
}

type Heard = Said & {
  readonly _tag: 'Heard';
  readonly preparing: number | null;
};

interface NotWritten {
  readonly noteId: string;
  readonly why: string;
  readonly words: ReadonlyArray<Word>;
}

type Told =
  | Heard
  | { readonly _tag: 'MicrophoneStarted' }
  | { readonly _tag: 'MicrophoneTaken' }
  | { readonly _tag: 'DropAsked' }
  | { readonly _tag: 'NotHeard'; readonly why: string }
  | {
      readonly _tag: 'Written';
      readonly words: ReadonlyArray<Word>;
      readonly isCutOff: boolean;
    };

type Tell<Message> = (message: Message) => Effect.Effect<void>;

export const writeDown = <E, R>(
  tell: Tell<Heard>,
  changes: Stream.Stream<NoteNow, E, R>,
) =>
  Effect.suspend(() => {
    let told: Heard | null = null;
    return changes.pipe(
      Stream.tap(({ words, draft, preparing }) => {
        const heard: Heard = { _tag: 'Heard', words, draft, preparing };
        if (Equal.equals(heard, told)) return Effect.void;
        told = heard;
        return tell(heard);
      }),
      Stream.runLast,
    );
  });

export const orNotHeard = (
  tell: Tell<{ readonly _tag: 'NotHeard'; readonly why: string }>,
) =>
  Effect.catchDefect((defect: unknown) =>
    tell({ _tag: 'NotHeard', why: String(defect) }),
  );

export const hear = (
  talk: Talk,
  {
    until,
    tell,
    notWritten,
  }: {
    readonly until: Effect.Effect<unknown>;
    readonly tell: Tell<Told>;
    readonly notWritten: (
      problem: NotWritten,
      recording: Recording,
    ) => Effect.Effect<void>;
  },
) =>
  Effect.gen(function* () {
    const { take } = yield* Microphone;
    const { record, lost } = yield* take(talk);
    yield* lost.pipe(
      Effect.flatMap((how) =>
        tell({ _tag: how === 'Taken' ? 'MicrophoneTaken' : 'DropAsked' }),
      ),
      Effect.forkScoped,
    );
    const recording = yield* record;
    yield* tell({ _tag: 'MicrophoneStarted' });
    let said: Said = { words: [], draft: [] };
    const unwritten = (why: string) =>
      notWritten(
        {
          noteId: recording.noteId,
          why,
          words: [...said.words, ...said.draft],
        },
        recording,
      );
    const last = yield* Effect.raceFirst(
      writeDown(
        (heard) =>
          Effect.suspend(() => {
            said = heard;
            return tell(heard);
          }),
        recording.changes,
      ),
      until.pipe(Effect.andThen(recording.stop), Effect.andThen(Effect.never)),
    ).pipe(Effect.catch(({ why }) => Effect.as(unwritten(why), null)));
    if (last === null) return;
    const note = Option.getOrNull(last);
    const problem = note?.problem ?? null;
    if (problem !== null) return yield* unwritten(problem);
    yield* tell({
      _tag: 'Written',
      words: note?.words ?? [],
      isCutOff: note?.state === 'Interrupted',
    });
  }).pipe(
    Effect.scoped,
    Effect.catch(({ why }) => tell({ _tag: 'NotHeard', why })),
    orNotHeard(tell),
  );
