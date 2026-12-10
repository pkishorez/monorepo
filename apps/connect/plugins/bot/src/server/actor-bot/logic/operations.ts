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
  approvalOf,
  approvalRowOf,
  approvalRowsOf,
  botOf,
  botRowOf,
  botRowsOf,
  type BotShape,
  entriesAfter,
  entriesOf,
  putApproval,
  putBot,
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

const declined = (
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
      const ids = yield* Ids;
      const bot: BotStored =
        found === null
          ? {
              id: yield* ids.next('bot'),
              harness: 'claude',
              ...fields,
              ranFor: now,
              createdAt: now,
            }
          : {
              ...found,
              ...fields,
              ranFor: same(found.schedule, input.schedule) ? found.ranFor : now,
            };
      yield* putBot(bot);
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
      yield* removeAll(id);
      yield* self.send({ _tag: 'BotRemoved', id });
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
      for (const approval of waitingOf(model, id)) {
        const answered = declined(approval, now, 'declined');
        yield* putApproval(answered);
        yield* self.send({ _tag: 'ApprovalSaved', approval: answered });
      }
      const session: SessionStored = {
        ...found,
        state: 'running',
        next: text,
        error: null,
        last: 'Starting…',
        updatedAt: now,
      };
      yield* putSession(session);
      yield* self.send({ _tag: 'SessionSaved', session });
      return sessionRowOf(session);
    }),
  stopSession: (self, { session: id }) =>
    Effect.gen(function* () {
      const { model } = yield* self.get;
      const found = sessionOf(model, id);
      if (found === null) return yield* new SessionNotFound({ id });
      if (found.state === 'running' && found.native !== null) {
        yield* (yield* Harness).cancel(found.native);
        const settled = yield* Effect.option(
          Effect.timeout(
            self.until(
              ({ model: now }) => sessionOf(now, id)?.state !== 'running',
            ),
            STOP_WITHIN,
          ),
        );
        const after =
          settled._tag === 'Some' ? sessionOf(settled.value.model, id) : null;
        if (after !== null && after.state !== 'running')
          return sessionRowOf(after);
      }
      const now = yield* Clock.currentTimeMillis;
      for (const approval of waitingOf(model, id)) {
        const answered = declined(approval, now, 'told');
        yield* putApproval(answered);
        yield* self.send({ _tag: 'ApprovalSaved', approval: answered });
      }
      const session: SessionStored = {
        ...found,
        state:
          found.state === 'running' || found.state === 'waiting'
            ? 'stopped'
            : found.state,
        next: null,
        updatedAt: now,
      };
      yield* putSession(session);
      yield* self.send({ _tag: 'SessionSaved', session });
      return sessionRowOf(session);
    }),
  answer: (self, { approval: id, approve }) =>
    Effect.gen(function* () {
      const { model } = yield* self.get;
      const found = approvalOf(model, id);
      if (found === null) return yield* new ApprovalNotFound({ id });
      if (found.state !== 'waiting') return yield* new AlreadyAnswered({ id });
      const now = yield* Clock.currentTimeMillis;
      const answered = declined(found, now, approve ? 'approved' : 'declined');
      yield* putApproval(answered);
      yield* self.send({ _tag: 'ApprovalSaved', approval: answered });
      const after = yield* self.get;
      const session = sessionOf(after.model, found.session);
      if (
        session !== null &&
        session.state === 'waiting' &&
        waitingOf(after.model, session.id).length === 0
      ) {
        const resumed: SessionStored = {
          ...session,
          state: 'running',
          last: 'Carrying on…',
          updatedAt: now,
        };
        yield* putSession(resumed);
        yield* self.send({ _tag: 'SessionSaved', session: resumed });
      }
      return approvalRowOf(answered);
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
