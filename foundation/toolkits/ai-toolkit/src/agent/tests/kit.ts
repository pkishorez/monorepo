import { Deferred, Effect, Stream, type Scope } from 'effect';
import { TestClock } from 'effect/testing';
import type {
  AgentRecord,
  Data,
  Event,
  Question,
  Reply,
  Session,
} from '../../projection/index.ts';
import type { AgentError, AgentService, Harness, Started } from '../index.ts';

type DataOf<T extends Data['type']> = Extract<Data, { readonly type: T }>;

export interface Played extends Started {
  readonly records: ReadonlyArray<AgentRecord>;
}

export interface Log {
  readonly events: ReadonlyArray<Event>;
  readonly records: (session?: string) => ReadonlyArray<AgentRecord>;
  readonly sessions: (session?: string) => ReadonlyArray<Session>;
  readonly until: <A extends string | object | true>(
    find: (event: Event) => A | undefined,
  ) => Effect.Effect<A>;
  readonly played: (started: Started) => Effect.Effect<Played>;
  readonly play: (
    start: Effect.Effect<Started, AgentError>,
  ) => Effect.Effect<Played, AgentError>;
}

export type OnAsked = (
  question: Question,
  session: string,
) => Effect.Effect<Reply | undefined, AgentError>;

export const listen = <H extends Harness>(
  service: AgentService<H>,
  onAsked: OnAsked = () => Effect.succeed(undefined),
): Effect.Effect<Log, never, Scope.Scope> =>
  Effect.gen(function* () {
    const events: Array<Event> = [];
    const waiting = new Set<(event: Event) => void>();
    const answered = new Set<string>();

    const answer = (event: Event) =>
      Effect.gen(function* () {
        if (event.type !== 'session') return;
        for (const question of event.questions) {
          const key = `${event.session}:${question.request}`;
          if (answered.has(key)) continue;
          answered.add(key);
          const reply = yield* onAsked(question, event.session);
          if (reply !== undefined)
            yield* service.respond(event.session, question.request, reply);
        }
        if (event.questions.length === 0) answered.clear();
      });

    yield* service.events.pipe(
      Stream.runForEach((event) =>
        Effect.gen(function* () {
          events.push(event);
          for (const hear of waiting) hear(event);
          yield* Effect.forkChild(answer(event));
        }),
      ),
      Effect.forkScoped,
    );

    const records = (session?: string) =>
      events.flatMap((event) =>
        event.type === 'record' &&
        (session === undefined || event.session === session)
          ? [event]
          : [],
      );

    const until: Log['until'] = <A extends string | object | true>(
      find: (event: Event) => A | undefined,
    ) =>
      Effect.suspend(() => {
        for (const event of events) {
          const found = find(event);
          if (found !== undefined) return Effect.succeed(found);
        }
        const heard = Deferred.makeUnsafe<A>();
        const hear = (event: Event) => {
          const found = find(event);
          if (found !== undefined)
            Deferred.doneUnsafe(heard, Effect.succeed(found));
        };
        waiting.add(hear);
        return Deferred.await(heard).pipe(
          Effect.ensuring(Effect.sync(() => waiting.delete(hear))),
        );
      });

    const played = (started: Started) =>
      until((event) =>
        event.type === 'record' &&
        event.run === started.run &&
        event.data.type === 'ended'
          ? true
          : undefined,
      ).pipe(
        Effect.map((): Played => ({
          ...started,
          records: records(started.session).filter(
            (record) => record.run === started.run,
          ),
        })),
      );

    return {
      events,
      records,
      sessions: (session) =>
        events.flatMap((event) =>
          event.type === 'session' &&
          (session === undefined || event.session === session)
            ? [event]
            : [],
        ),
      until,
      played,
      play: (start) => Effect.flatMap(start, played),
    };
  });

export const only = <T extends Data['type']>(
  { records }: { readonly records: ReadonlyArray<AgentRecord> },
  type: T,
): ReadonlyArray<DataOf<T>> =>
  records.flatMap(({ data }) =>
    data.type === type ? [data as DataOf<T>] : [],
  );

export const types = ({
  records,
}: {
  readonly records: ReadonlyArray<AgentRecord>;
}): ReadonlyArray<string> =>
  records.map(({ data }) => data.type).filter((type) => type !== 'raw');

export const statuses = (
  sessions: ReadonlyArray<Session>,
): ReadonlyArray<string> => sessions.map(({ status }) => status);

export const ending = (played: Played): DataOf<'ended'> => {
  const last = played.records.at(-1)?.data;
  if (last?.type !== 'ended') throw new Error('No ended last');
  return last;
};

export const lastText = (played: Played): string => {
  const texts = only(played, 'text').filter(
    ({ agent, channel }) => agent === null && channel === 'text',
  );
  const block = texts.at(-1)?.block;
  return texts.reduce(
    (all, text) =>
      text.block === block ? all.slice(0, text.offset) + text.text : all,
    '',
  );
};

const STILL = 3;

export const still = (log: Log): Effect.Effect<Session | undefined> =>
  Effect.gen(function* () {
    let seen = -1;
    let rounds = 0;
    while (rounds < STILL) {
      rounds = seen === log.events.length ? rounds + 1 : 0;
      seen = log.events.length;
      yield* TestClock.adjust('1 second');
      yield* Effect.promise(
        () => new Promise<void>((done) => setImmediate(done)),
      );
    }
    return log.sessions().at(-1);
  });

export const rest = (log: Log): Effect.Effect<Session> =>
  Effect.gen(function* () {
    while (true) {
      const session = yield* still(log);
      if (session?.status === 'idle' && session.jobs.length === 0)
        return session;
    }
  });

export const firstAsked = (log: Log): Effect.Effect<Question> =>
  log.until((event) =>
    event.type === 'session' ? event.questions[0] : undefined,
  );

export const firstChoice = (question: Question): Reply =>
  Object.fromEntries(
    question.items.map((item) => [
      item.id,
      {
        choices: item.choices.slice(0, 1).map((choice) => choice.id),
        ...(item.choices.length === 0 ? { text: 'fine' } : {}),
      },
    ]),
  );
