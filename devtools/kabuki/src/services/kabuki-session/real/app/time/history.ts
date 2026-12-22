import { Effect, Queue, Stream } from 'effect';
import type { Runtime } from '@kestack/kabuki';
import type { AnyActor } from '@kestack/kabuki/types';
import type { AppRuntime } from '@kestack/kabuki/app/types';
import type {
  Cursor,
  Entry,
  HistoryAsked,
  Now,
  Told,
} from '../../../../../server/rpc/session/contract/index.ts';
import { tagOf } from '../shapes/encode.ts';
import { playedOf } from './played.ts';
import { startRecorder } from './recorder.ts';
import type { Recorded, Recorder } from './recorder.ts';

const pageOf = () => globalThis.location?.href ?? '';

const sent = new WeakMap<Recorded, Omit<Entry, 'parent'>>();

const entryOf = (
  actor: AnyActor,
  recorder: Recorder,
  recorded: Recorded,
  parent: number | null,
): Entry => {
  let made = sent.get(recorded);
  if (!made) {
    const { entry, id } = recorded;
    const { outcome, changes } = playedOf(actor, recorder, recorded);
    made = {
      id,
      to: entry.to,
      tag: tagOf(entry),
      from: entry.from,
      at: entry.at,
      outcome,
      changed: changes.length > 0,
    };
    sent.set(recorded, made);
  }
  return { ...made, parent };
};

const bases = new WeakMap<Recorder, string>();

const epochOf = (recorder: Recorder) => {
  let base = bases.get(recorder);
  if (base === undefined)
    bases.set(recorder, (base = Math.random().toString(36).slice(2, 10)));
  return `${base}.${recorder.line}`;
};

const failureOf = (app: AppRuntime) => {
  const { failure } = app;
  if (!failure) return null;
  const { error } = failure;
  return `${failure.what}: ${error instanceof Error ? error.message : String(error)}`;
};

const nowOf = (
  app: AppRuntime,
  recorder: Recorder,
  runtime: Runtime,
  revision: number,
): Now => ({
  head: recorder.head,
  previewing: app.seeking ? (recorder.seeking ?? 'start') : null,
  running: runtime.running,
  failure: failureOf(app),
  url: pageOf(),
  revision,
});

const changes = (recorder: Recorder) =>
  Stream.callback<void>(
    (queue) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          let told = pageOf();
          const tell = () => {
            told = pageOf();
            Queue.offerUnsafe(queue, undefined);
          };
          const moved = () => {
            if (pageOf() !== told) tell();
          };
          const changed = () => {
            tell();
            setTimeout(moved, 0);
          };
          tell();
          globalThis.addEventListener?.('popstate', moved);
          const unsubscribe = recorder.subscribe(changed);
          return () => {
            unsubscribe();
            globalThis.removeEventListener?.('popstate', moved);
          };
        }),
        (stop) => Effect.sync(stop),
      ),
    { bufferSize: 1, strategy: 'sliding' },
  );

export const historyOf = (
  app: AppRuntime,
  { from }: HistoryAsked,
): Stream.Stream<Told> =>
  Stream.suspend(() => {
    const recorder = startRecorder(app);
    let revision = 0;
    let cursor: Cursor | undefined = from;
    const batchOf = (): Told | undefined => {
      const { runtime } = app;
      if (!runtime) return undefined;
      const epoch = epochOf(recorder);
      const after = cursor?.epoch === epoch ? cursor.after : null;
      const kept = recorder.entries;
      const entries = kept.flatMap((recorded, index) =>
        after === null || recorded.id > after
          ? [
              entryOf(
                runtime.actor,
                recorder,
                recorded,
                kept[index - 1]?.id ?? null,
              ),
            ]
          : [],
      );
      cursor = { epoch, after: entries.at(-1)?.id ?? after };
      return {
        now: nowOf(app, recorder, runtime, revision++),
        epoch,
        entries,
        roots: kept.length === 0 ? [] : [kept[0]!.id],
      };
    };
    return changes(recorder).pipe(
      Stream.map(batchOf),
      Stream.filter((batch): batch is Told => batch !== undefined),
    );
  });
