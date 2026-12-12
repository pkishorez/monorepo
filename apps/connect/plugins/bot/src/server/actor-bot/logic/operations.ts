import { Clock, Effect, Stream } from 'effect';
import { agent, type Message } from '@kestack/ai-toolkit/projection';
import type { OperationsOf } from '@kestack/kabuki/types';
import {
  AlreadyAnswered,
  ApprovalNotFound,
  BotNotFound,
  type Catalogue,
  SessionBusy,
  SessionNotFound,
  type Status,
} from '../../../actions.ts';
import type {
  ApprovalStored,
  BotStored,
  EntryStored,
  SessionStored,
} from '../../../tables.ts';
import { Harness } from '../../services/harness/contract/index.ts';
import { Ids } from '../../services/ids/contract/index.ts';
import { Upstream } from '../../services/upstream/contract/index.ts';
import {
  addBot,
  approvalNow,
  approvalOf,
  approvalRowOf,
  approvalRowsOf,
  botOf,
  botRowOf,
  botRowsOf,
  type BotShape,
  editBot,
  entriesAfter,
  entriesOf,
  openOf,
  putApproval,
  putFavourites,
  putSession,
  removeAll,
  RUN_NOW,
  sessionOf,
  sessionRowOf,
  sessionRowsOf,
  waitingOf,
} from './shared/index.ts';

const TITLE_MAX = 60;

const STOP_WITHIN = '10 seconds';

const same = <A>(a: A, b: A) => JSON.stringify(a) === JSON.stringify(b);

const titleOf = (text: string) => {
  const line = text.trim().split('\n')[0] ?? '';
  return line.length > TITLE_MAX ? `${line.slice(0, TITLE_MAX - 1)}…` : line;
};

const statusOf = (favourites: ReadonlyArray<string>) =>
  Effect.map(
    Effect.flatMap(Harness, (harness) => harness.status),
    (status): Status => ({ harness: 'claude', ...status, favourites }),
  );

const messageOf = (entry: EntryStored): Message | undefined => {
  const data: unknown = JSON.parse(entry.data);
  const id = `${entry.session}:${entry.id}`;
  if (entry.kind === 'bot') {
    const note =
      typeof data === 'object' && data !== null
        ? (data as Record<string, unknown>)
        : {};
    const text = typeof note['text'] === 'string' ? note['text'] : '';
    return note['type'] === 'prompt'
      ? {
          id,
          at: entry.at,
          agent: null,
          role: 'user',
          parts: [{ type: 'prompt', text, images: [], steered: false }],
        }
      : {
          id,
          at: entry.at,
          agent: null,
          role: 'system',
          parts: [{ type: 'notice', text }],
        };
  }
  const message = agent.project({
    id,
    entry: data as Parameters<typeof agent.project>[0]['entry'],
  });
  if (message === undefined) return undefined;
  const parts = message.parts.filter((part) => part.type !== 'prompt');
  return parts.length === 0 ? undefined : { ...message, parts };
};

const settled = (
  approval: ApprovalStored,
  now: number,
  state: ApprovalStored['state'],
) => ({
  ...approval,
  state,
  answeredAt: now,
});

export const operations = {
  saveBot: (self, input) =>
    Effect.gen(function* () {
      const { model } = yield* self.get;
      const now = yield* Clock.currentTimeMillis;
      const found = input.id === null ? null : botOf(model, input.id);
      if (input.id !== null && found === null)
        return yield* new BotNotFound({ id: input.id });
      const fields = {
        name: input.name,
        instructions: input.instructions,
        model: input.model,
        apps: input.apps,
        web: input.web,
        schedule: input.schedule,
      };
      const bot: BotStored =
        found === null
          ? {
              id: yield* (yield* Ids).next('bot'),
              harness: 'claude',
              ...fields,
              ranFor: now,
              createdAt: now,
            }
          : yield* editBot(
              found.id,
              same(found.schedule, input.schedule)
                ? fields
                : { ...fields, ranFor: now },
            );
      if (found === null) yield* addBot(bot);
      yield* self.send({ _tag: 'BotSaved', bot });
      return botRowOf(bot, now);
    }),
  removeBot: (self, { id }) =>
    Effect.gen(function* () {
      const { model } = yield* self.get;
      if (botOf(model, id) === null) return yield* new BotNotFound({ id });
      const harness = yield* Harness;
      for (const session of model.sessions)
        if (
          session.bot === id &&
          session.state === 'running' &&
          session.native !== null
        )
          yield* harness.cancel(session.native);
      yield* self.send({ _tag: 'BotRemoved', id });
      yield* removeAll(id);
      return { removed: id };
    }),
  runBot: (self, { bot: id, message }) =>
    Effect.gen(function* () {
      const { model } = yield* self.get;
      const bot = botOf(model, id);
      if (bot === null) return yield* new BotNotFound({ id });
      const now = yield* Clock.currentTimeMillis;
      const session: SessionStored = {
        id: yield* (yield* Ids).next('session'),
        bot: id,
        title: message === null ? 'Run now' : titleOf(message),
        state: 'running',
        startedBy: message === null ? 'run' : 'message',
        turn: 1,
        native: null,
        next: message ?? RUN_NOW,
        error: null,
        last: 'Starting…',
        entries: 0,
        createdAt: now,
        updatedAt: now,
      };
      yield* putSession(session);
      yield* self.send({ _tag: 'SessionSaved', session });
      return sessionRowOf(session);
    }),
  sendMessage: (self, { session: id, text }) =>
    Effect.gen(function* () {
      const { model } = yield* self.get;
      const found = sessionOf(model, id);
      if (found === null) return yield* new SessionNotFound({ id });
      if (found.state === 'running') return yield* new SessionBusy({ id });
      if (botOf(model, found.bot) === null)
        return yield* new BotNotFound({ id: found.bot });
      const now = yield* Clock.currentTimeMillis;
      const answers = waitingOf(model, id).map((approval) =>
        settled(approval, now, 'declined'),
      );
      const session: SessionStored = {
        ...found,
        state: 'running',
        turn: found.turn + 1,
        next: text,
        error: null,
        last: 'Starting…',
        updatedAt: now,
      };
      yield* putSession(session);
      for (const approval of answers) yield* putApproval(approval);
      yield* self.send({ _tag: 'SessionSaved', session });
      for (const approval of answers)
        yield* self.send({ _tag: 'ApprovalSaved', approval });
      return sessionRowOf(session);
    }),
  stopSession: (self, { session: id }) =>
    Effect.gen(function* () {
      const { model } = yield* self.get;
      const found = sessionOf(model, id);
      if (found === null) return yield* new SessionNotFound({ id });
      if (found.state === 'running' && found.native !== null) {
        yield* (yield* Harness).cancel(found.native);
        yield* Effect.option(
          Effect.timeout(
            self.until(
              ({ model: now }) => sessionOf(now, id)?.state !== 'running',
            ),
            STOP_WITHIN,
          ),
        );
      }
      const { model: after } = yield* self.get;
      const now = yield* Clock.currentTimeMillis;
      const current = sessionOf(after, id) ?? found;
      const session: SessionStored = {
        ...current,
        state:
          current.state === 'running' || current.state === 'waiting'
            ? 'stopped'
            : current.state,
        next: null,
        updatedAt: now,
      };
      yield* self.send({ _tag: 'SessionSaved', session });
      yield* putSession(session);
      for (const approval of openOf(after, id)) {
        const closed = settled(approval, now, 'told');
        yield* putApproval(closed);
        yield* self.send({ _tag: 'ApprovalSaved', approval: closed });
      }
      return sessionRowOf(session);
    }),
  answer: (self, { approval: id, approve }) =>
    Effect.gen(function* () {
      const { model } = yield* self.get;
      const found = approvalOf(model, id);
      if (found === null) return yield* new ApprovalNotFound({ id });
      const stored = yield* approvalNow(found.session, id);
      if (stored?.state !== 'waiting')
        return yield* new AlreadyAnswered({ id });
      const now = yield* Clock.currentTimeMillis;
      const approval = settled(stored, now, approve ? 'approved' : 'declined');
      yield* putApproval(approval);
      yield* self.send({ _tag: 'ApprovalSaved', approval });
      return approvalRowOf(approval);
    }),
  setFavourites: (self, { models }) =>
    Effect.gen(function* () {
      const favourites = [...new Set(models)];
      yield* putFavourites(favourites);
      yield* self.send({ _tag: 'FavouritesSaved', favourites });
      return yield* statusOf(favourites);
    }),
  status: (self) =>
    Effect.flatMap(self.get, ({ model }) => statusOf(model.favourites)),
  apps: () =>
    Effect.flatMap(Upstream, (upstream) => upstream.computers).pipe(
      Effect.map((places): Catalogue => ({
        computers: places.map((place) => ({
          ...place,
          apps: place.apps.filter((app) => app.name !== 'bot'),
        })),
        problem: null,
      })),
      Effect.catch(({ why }) =>
        Effect.succeed<Catalogue>({ computers: [], problem: why }),
      ),
    ),
  watchBots: (self) =>
    self.changes.pipe(
      Stream.mapEffect(({ model }) =>
        Effect.map(Clock.currentTimeMillis, (now) => botRowsOf(model, now)),
      ),
      Stream.changesWith(same),
    ),
  watchSessions: (self) =>
    self.changes.pipe(
      Stream.map(({ model }) => sessionRowsOf(model)),
      Stream.changesWith(same),
    ),
  watchApprovals: (self) =>
    self.changes.pipe(
      Stream.map(({ model }) => approvalRowsOf(model)),
      Stream.changesWith(same),
    ),
  messages: (self, { session }) =>
    Stream.unwrap(
      Effect.gen(function* () {
        const { model } = yield* self.get;
        if (sessionOf(model, session) === null)
          return yield* new SessionNotFound({ id: session });
        let seen = 0;
        const shown: Array<Message> = [];
        return self.changes.pipe(
          Stream.map(({ model: now }) => entriesOf(now, session) ?? 0),
          Stream.changes,
          Stream.mapEffect((count) =>
            Effect.gen(function* () {
              if (count <= seen) return shown.slice();
              const fresh = yield* entriesAfter(session, seen - 1);
              for (const entry of fresh) {
                const message = messageOf(entry);
                if (message !== undefined) shown.push(message);
              }
              seen = Math.max(
                seen,
                ...fresh.map((entry) => Number(entry.id) + 1),
              );
              return shown.slice();
            }),
          ),
        );
      }),
    ),
} satisfies OperationsOf<typeof BotShape>;
