import {
  chmodSync,
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  Effect,
  Layer,
  PubSub,
  Queue,
  Schema,
  Scope,
  Semaphore,
  Stream,
  SubscriptionRef,
} from 'effect';
import { SQLite } from '@kestack/std-toolkit/db/sqlite';
import { makeNodeSQLite } from '@kestack/std-toolkit/db/sqlite/node';
import {
  type Attention,
  ChatStatus,
  type ChatInfo,
  HeldRisk,
  LEARNINGS_FILE,
  ModelChoice,
  SKILL_FILE,
} from '@kestack/connect-protocol/agent';
import { CHAT_CREDENTIAL_MAX_AGE } from '@kestack/connect-protocol/forward';
import { PluginName } from '@kestack/connect-protocol/package';
import {
  type ApprovalState,
  type ChatEdit,
  Chats,
  ChatsFailed,
  type KeptApproval,
  type KeptChat,
  type OfKept,
  type Stored,
} from '../contract/index.js';
import { fromLine, upsertLearning } from './learnings.js';
import {
  projector,
  type Row,
  TURN_ENDS,
} from '../../../server/rpc/chats/contract/index.js';
import { chatsTable } from './table.js';

export { chatsTable } from './table.js';

const BUSY_TIMEOUT = 5_000;

const AGENT = 'agent';

const DATABASE = 'chats.db';

const SEQ = 9;

export const INTERRUPTED =
  'ke-connect stopped while this ran. Send a message to carry on.';

const failed = (what: string) => (cause: unknown) =>
  new ChatsFailed({
    message: `${what}: ${cause instanceof Error ? cause.message : String(cause)}`,
  });

const isPlugin = Schema.is(PluginName);
const isStatus = Schema.is(ChatStatus);
const isModel = Schema.is(ModelChoice);
const isRisk = Schema.is(HeldRisk);
const STATES = new Set<string>(['waiting', 'approved', 'declined']);

export const seqOf = (n: number) => String(n).padStart(SEQ, '0');

const keyOf = (plugin: string, chat: string) => `${plugin}/${chat}`;

type ChatRow = typeof chatsTable.entities.chats.meta.schema.Type;
type ApprovalRow = typeof chatsTable.entities.approvals.meta.schema.Type;

const keptOf = (row: ChatRow): KeptChat => ({
  id: row.id,
  plugin: row.plugin,
  computer: row.computer,
  target: row.target,
  model: isModel(row.model)
    ? row.model
    : { provider: 'claude', model: row.model.model },
  session: row.session,
  title: row.title,
  status: isStatus(row.status) ? row.status : 'failed',
  startedAt: row.startedAt,
  updatedAt: row.updatedAt,
  tokens: row.tokens,
  next: row.next,
  unseen: row.unseen,
  events: row.events,
  skill: row.skill,
});

const rowOf = (chat: KeptChat): ChatRow => ({
  ...chat,
  model: { ...chat.model },
  tokens: { ...chat.tokens },
});

const writtenOf = (edit: ChatEdit): ChatEdit =>
  Object.fromEntries(
    Object.entries(edit)
      .filter(([, value]) => value !== undefined)
      .map(([name, value]) => [
        name,
        typeof value === 'object' && value !== null ? { ...value } : value,
      ]),
  ) as ChatEdit;

const approvalOf = (row: ApprovalRow): KeptApproval => ({
  ...row,
  risk: isRisk(row.risk) ? row.risk : 'danger',
  state: (STATES.has(row.state) ? row.state : 'declined') as ApprovalState,
});

export const infoOf = (chat: KeptChat): ChatInfo => ({
  id: chat.id,
  plugin: chat.plugin,
  computer: chat.computer,
  target: chat.target,
  model: chat.model,
  title: chat.title,
  status: chat.status,
  startedAt: chat.startedAt,
  updatedAt: chat.updatedAt,
  tokens: chat.tokens,
});

export const attentionOf = (chat: KeptChat): Attention | null =>
  chat.status === 'waiting'
    ? {
        plugin: chat.plugin,
        computer: chat.computer,
        chat: chat.id,
        why: 'waiting',
        at: chat.updatedAt,
      }
    : (chat.status === 'done' || chat.status === 'failed') && chat.unseen
      ? {
          plugin: chat.plugin,
          computer: chat.computer,
          chat: chat.id,
          why: 'ended',
          at: chat.updatedAt,
        }
      : null;

const ownFile = (db: string) => {
  if (!existsSync(db)) closeSync(openSync(db, 'a', 0o600));
  chmodSync(db, 0o600);
};

interface Kept<T> {
  readonly value: T;
  readonly meta: { readonly _d?: boolean };
}

const every = <T>(
  page: (
    after: unknown,
  ) => Effect.Effect<
    { readonly items: ReadonlyArray<Kept<T>>; readonly hasMore: boolean },
    unknown,
    any
  >,
): Effect.Effect<ReadonlyArray<T>, unknown, any> =>
  Effect.gen(function* () {
    const found: Array<T> = [];
    let after: Kept<T> | undefined;
    while (true) {
      const { items, hasMore } = yield* page(after);
      for (const item of items)
        if (item.meta._d !== true) found.push(item.value);
      after = items.at(-1);
      if (!hasMore || after === undefined) break;
    }
    return found;
  });

const afterOf = (after: unknown) =>
  after === undefined ? {} : { after: after as never };

const writeAtomically = (file: string, text: string) => {
  const temp = `${file}.${process.pid}.partial`;
  writeFileSync(temp, text, { mode: 0o600 });
  renameSync(temp, file);
};

export const layer = (options: ChatsOptions) =>
  Layer.effect(
    Chats,
    Effect.gen(function* () {
      const opened = new Map<
        string,
        Layer.Layer<
          Effect.Services<ReturnType<typeof chatsTable.entities.chats.get>>
        >
      >();
      const opening = yield* Semaphore.make(1);
      const writing = yield* Semaphore.make(1);
      const appended = yield* PubSub.unbounded<{
        readonly key: string;
        readonly row: Row;
        readonly seq: number;
      }>();
      const asks = yield* Queue.unbounded<OfKept>();
      const attention = yield* SubscriptionRef.make<
        ReadonlyMap<string, Attention>
      >(new Map());
      const followers = new Map<string, number>();
      const cancels = new Map<string, Effect.Effect<void>>();
      const credentials = new Map<
        string,
        { readonly value: string; readonly at: number }
      >();
      const now = options.now ?? Date.now;
      const scope = yield* Effect.scope;

      const folderOf = (plugin: string) =>
        isPlugin(plugin)
          ? Effect.succeed(join(options.plugins, plugin))
          : Effect.fail(
              new ChatsFailed({ message: `${plugin} is not a Plugin name` }),
            );
      const agentFolder = (plugin: string) =>
        Effect.flatMap(folderOf(plugin), (folder) =>
          Effect.try({
            try: () => {
              const at = join(folder, AGENT);
              mkdirSync(at, { recursive: true, mode: 0o700 });
              return at;
            },
            catch: failed(`The agent folder of ${plugin} cannot be made`),
          }),
        );

      const tableOf = (plugin: string) =>
        opening.withPermits(1)(
          Effect.gen(function* () {
            const held = opened.get(plugin);
            if (held !== undefined) return held;
            const folder = yield* agentFolder(plugin);
            const db = join(folder, DATABASE);
            const file = yield* Effect.try({
              try: () => {
                ownFile(db);
                return new DatabaseSync(db, { timeout: BUSY_TIMEOUT });
              },
              catch: failed(`${db} cannot be opened`),
            });
            yield* Scope.addFinalizer(
              scope,
              Effect.sync(() => file.close()),
            );
            const bound = SQLite.bind(chatsTable, {
              database: makeNodeSQLite({ database: file }),
              mode: 'persistent',
            });
            yield* bound.setup.pipe(
              Effect.mapError(failed(`${db} cannot be opened`)),
            );
            opened.set(plugin, bound.layer);
            return bound.layer;
          }),
        );

      const inTable = <A>(
        plugin: string,
        what: string,
        run: Effect.Effect<A, unknown, any>,
      ): Effect.Effect<A, ChatsFailed> =>
        Effect.flatMap(tableOf(plugin), (table) =>
          run.pipe(Effect.provide(table), Effect.mapError(failed(what))),
        ) as Effect.Effect<A, ChatsFailed>;

      const rows = chatsTable.entities;

      const chatNow = (plugin: string, chat: string) =>
        inTable(
          plugin,
          `Chat ${chat} cannot be read`,
          Effect.map(rows.chats.get({ id: chat }), (row) =>
            row === null || row.meta._d === true ? null : keptOf(row.value),
          ),
        );

      const noted = (chat: KeptChat) =>
        SubscriptionRef.update(attention, (held) => {
          const next = new Map(held);
          const key = keyOf(chat.plugin, chat.id);
          const seen = attentionOf(chat);
          if (seen === null) next.delete(key);
          else next.set(key, seen);
          return next;
        });

      const allChats = (plugin: string) =>
        inTable(
          plugin,
          `The Chats of ${plugin} cannot be read`,
          every<ChatRow>((after) =>
            rows.chats.query('primary', { pk: {}, '>=': null }, afterOf(after)),
          ),
        ).pipe(Effect.map((found) => found.map(keptOf)));

      const edit = (
        plugin: string,
        chat: string,
        change: Parameters<Chats['Service']['edit']>[2],
      ) =>
        writing.withPermits(1)(
          Effect.gen(function* () {
            const held = yield* chatNow(plugin, chat);
            if (held === null)
              return yield* new ChatsFailed({ message: `No Chat ${chat}` });
            const asked = typeof change === 'function' ? change(held) : change;
            const ends = asked.status === 'done' || asked.status === 'failed';
            const written = writtenOf({
              ...asked,
              ...(ends && asked.unseen === undefined
                ? { unseen: (followers.get(keyOf(plugin, chat)) ?? 0) === 0 }
                : {}),
              updatedAt: asked.updatedAt ?? now(),
            });
            const next: KeptChat = { ...held, ...written };
            yield* inTable(
              plugin,
              `Chat ${chat} cannot be kept`,
              rows.chats.getAndUpdate({ id: chat }, written),
            );
            if (ends) credentials.delete(keyOf(plugin, chat));
            yield* noted(next);
            return next;
          }),
        );

      const storedRows = (plugin: string, chat: string, from: number) =>
        inTable(
          plugin,
          `The events of ${chat} cannot be read`,
          every<Row & { readonly chat: string }>((after) =>
            rows.events.query(
              'primary',
              { pk: { chat }, '>=': { id: seqOf(from) } },
              afterOf(after),
            ),
          ),
        );

      const follow = (
        plugin: string,
        chat: string,
        from: number,
        untilTurnEnds: boolean,
      ) =>
        Stream.unwrap(
          Effect.gen(function* () {
            const key = keyOf(plugin, chat);
            followers.set(key, (followers.get(key) ?? 0) + 1);
            yield* Effect.addFinalizer(() =>
              Effect.sync(() =>
                followers.set(key, Math.max((followers.get(key) ?? 1) - 1, 0)),
              ),
            );
            const live = yield* PubSub.subscribe(appended);
            const held = yield* chatNow(plugin, chat);
            if (held === null)
              return Stream.fail(
                new ChatsFailed({ message: `No Chat ${chat}` }),
              );
            if (from === 0 && held.unseen)
              yield* edit(plugin, chat, {
                unseen: false,
                updatedAt: held.updatedAt,
              });
            const project = projector();
            const stored = yield* storedRows(plugin, chat, from);
            const last = from + stored.length - 1;
            const replayed = Stream.fromIterable(stored.flatMap(project));
            const later = Stream.fromSubscription(live).pipe(
              Stream.filter((item) => item.key === key && item.seq > last),
              Stream.flatMap((item) => Stream.fromIterable(project(item.row))),
            );
            const all = Stream.concat(replayed, later);
            return untilTurnEnds
              ? all.pipe(Stream.takeUntil((event) => TURN_ENDS.has(event._tag)))
              : all;
          }),
        );

      const learningsFile = (plugin: string) =>
        Effect.map(agentFolder(plugin), (folder) =>
          join(folder, LEARNINGS_FILE),
        );

      const readLearnings = (plugin: string) =>
        Effect.flatMap(learningsFile(plugin), (file) =>
          Effect.try({
            try: () => (existsSync(file) ? readFileSync(file, 'utf8') : ''),
            catch: failed(`The learnings of ${plugin} cannot be read`),
          }),
        );

      const append = (plugin: string, chat: string, stored: Stored) =>
        writing.withPermits(1)(
          Effect.gen(function* () {
            const held = yield* chatNow(plugin, chat);
            if (held === null)
              return yield* new ChatsFailed({ message: `No Chat ${chat}` });
            const at =
              stored.kind === 'agent' ? stored.entry.at : stored.event.at;
            const row: Row & { readonly chat: string } = {
              id: seqOf(held.events),
              chat,
              at,
              kind: stored.kind,
              data: JSON.stringify(
                stored.kind === 'agent' ? stored.entry : stored.event,
              ),
            };
            yield* inTable(
              plugin,
              `An event of ${chat} cannot be kept`,
              Effect.andThen(
                rows.events.insert(row),
                rows.chats.getAndUpdate(
                  { id: chat },
                  { events: held.events + 1 },
                ),
              ),
            );
            yield* PubSub.publish(appended, {
              key: keyOf(plugin, chat),
              row,
              seq: held.events,
            });
          }),
        );

      return Chats.of({
        list: (plugin) =>
          Effect.map(allChats(plugin), (found) =>
            found
              .sort(
                (a, b) => b.startedAt - a.startedAt || (a.id < b.id ? 1 : -1),
              )
              .map(infoOf),
          ),
        chat: chatNow,
        create: (chat) =>
          Effect.gen(function* () {
            yield* inTable(
              chat.plugin,
              `Chat ${chat.id} cannot be kept`,
              rows.chats.insert(rowOf(chat)),
            );
            yield* noted(chat);
          }),
        edit,
        append,
        events: (plugin, chat, { from, untilTurnEnds }) =>
          follow(plugin, chat, from, untilTurnEnds),
        approvals: (plugin, chat) =>
          inTable(
            plugin,
            `The approvals of ${chat} cannot be read`,
            every<ApprovalRow>((after) =>
              rows.approvals.query(
                'primary',
                { pk: { chat }, '>=': null },
                afterOf(after),
              ),
            ),
          ).pipe(
            Effect.map((found) =>
              found.map(approvalOf).sort((a, b) => a.askedAt - b.askedAt),
            ),
          ),
        putApproval: (plugin, approval) =>
          inTable(
            plugin,
            `Approval ${approval.id} cannot be kept`,
            Effect.gen(function* () {
              const key = { chat: approval.chat, id: approval.id };
              const found = yield* rows.approvals.get(key);
              if (found === null) yield* rows.approvals.insert({ ...approval });
              else {
                const { id: _, chat: __, ...rest } = approval;
                yield* rows.approvals.getAndUpdate(key, rest);
              }
            }),
          ),
        answer: (plugin, { chat, approval, approve, at }) =>
          writing.withPermits(1)(
            Effect.gen(function* () {
              const key = { chat, id: approval };
              const found = yield* inTable(
                plugin,
                `Approval ${approval} cannot be read`,
                rows.approvals.get(key),
              );
              if (found === null || found.meta._d === true)
                return yield* new ChatsFailed({
                  message: `This Chat holds no call ${approval}`,
                });
              const held = approvalOf(found.value);
              if (held.state !== 'waiting')
                return yield* new ChatsFailed({
                  message: `That call was already ${held.state}`,
                });
              const state: ApprovalState = approve ? 'approved' : 'declined';
              yield* inTable(
                plugin,
                `Approval ${approval} cannot be kept`,
                rows.approvals.getAndUpdate(key, { state, answeredAt: at }),
              );
              return { ...held, state, answeredAt: at };
            }),
          ),
        learnings: readLearnings,
        saveLearning: (plugin, learning) =>
          writing.withPermits(1)(
            Effect.gen(function* () {
              const file = yield* learningsFile(plugin);
              const text = yield* readLearnings(plugin);
              yield* Effect.try({
                try: () =>
                  writeAtomically(
                    file,
                    upsertLearning(text, {
                      title: learning.title,
                      learned: learning.learned,
                      why: learning.why,
                      from: fromLine(learning.at, learning.chat),
                    }),
                  ),
                catch: failed(`The learnings of ${plugin} cannot be kept`),
              });
            }),
          ),
        skill: (plugin) =>
          Effect.map(Effect.option(folderOf(plugin)), (folder) => {
            if (folder._tag === 'None') return null;
            const file = join(folder.value, 'package', SKILL_FILE);
            try {
              return existsSync(file) ? readFileSync(file, 'utf8') : null;
            } catch {
              return null;
            }
          }),
        work: (plugin) =>
          Effect.flatMap(agentFolder(plugin), (folder) =>
            Effect.try({
              try: () => {
                const at = join(folder, 'work');
                mkdirSync(at, { recursive: true, mode: 0o700 });
                return at;
              },
              catch: failed(`The work folder of ${plugin} cannot be made`),
            }),
          ),
        ask: (plugin, chat) =>
          Effect.asVoid(Queue.offer(asks, { plugin, chat })),
        asked: Stream.fromQueue(asks),
        keepCredential: (plugin, chat, credential) =>
          Effect.sync(() => {
            const at = now();
            for (const [key, kept] of credentials)
              if (at - kept.at > CHAT_CREDENTIAL_MAX_AGE)
                credentials.delete(key);
            credentials.set(keyOf(plugin, chat), { value: credential, at });
          }),
        credential: (plugin, chat) =>
          Effect.sync(() => {
            const key = keyOf(plugin, chat);
            const kept = credentials.get(key);
            if (kept === undefined) return null;
            if (now() - kept.at <= CHAT_CREDENTIAL_MAX_AGE) return kept.value;
            credentials.delete(key);
            return null;
          }),
        running: (plugin, chat, cancel) =>
          Effect.acquireRelease(
            Effect.sync(() => cancels.set(keyOf(plugin, chat), cancel)),
            () =>
              Effect.sync(() => {
                if (cancels.get(keyOf(plugin, chat)) === cancel)
                  cancels.delete(keyOf(plugin, chat));
              }),
          ).pipe(Effect.asVoid),
        cancel: (plugin, chat) =>
          Effect.suspend(() => {
            const cancel = cancels.get(keyOf(plugin, chat));
            return cancel === undefined
              ? Effect.succeed(false)
              : Effect.as(cancel, true);
          }),
        attention: SubscriptionRef.changes(attention).pipe(
          Stream.map((held) => [...held.values()].sort((a, b) => b.at - a.at)),
        ),
        recover: Effect.gen(function* () {
          const plugins = existsSync(options.plugins)
            ? readdirSync(options.plugins).filter(
                (plugin) =>
                  isPlugin(plugin) &&
                  existsSync(join(options.plugins, plugin, AGENT, DATABASE)),
              )
            : [];
          const again: Array<OfKept> = [];
          for (const plugin of plugins) {
            for (const chat of yield* allChats(plugin)) {
              yield* noted(chat);
              if (chat.status !== 'running') continue;
              const approvals = yield* inTable(
                plugin,
                `The approvals of ${chat.id} cannot be read`,
                every<ApprovalRow>((after) =>
                  rows.approvals.query(
                    'primary',
                    { pk: { chat: chat.id }, '>=': null },
                    afterOf(after),
                  ),
                ),
              );
              const owed = approvals.some(
                (approval) => approval.state !== 'waiting' && !approval.told,
              );
              if (owed || chat.next !== null) {
                again.push({ plugin, chat: chat.id });
                continue;
              }
              yield* append(plugin, chat.id, {
                kind: 'chat',
                event: { _tag: 'Failed', why: INTERRUPTED, at: now() },
              });
              yield* edit(plugin, chat.id, { status: 'failed' });
            }
          }
          return again;
        }),
      });
    }),
  );

export interface ChatsOptions {
  readonly plugins: string;
  readonly now?: () => number;
}
