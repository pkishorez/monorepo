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
  Schema,
  Scope,
  Semaphore,
  Stream,
} from 'effect';
import { SQLite } from '@kestack/std-toolkit/db/sqlite';
import { makeNodeSQLite } from '@kestack/std-toolkit/db/sqlite/node';
import {
  ChatStatus,
  type ChatInfo,
  HeldRisk,
  LEARNINGS_FILE,
  ModelChoice,
  SKILL_FILE,
} from '@kestack/connect-plugin-contract/shared';
import { PluginName } from '@kestack/connect-plugin-contract/shared';
import {
  type ApprovalState,
  type ChatEdit,
  Chats,
  ChatsFailed,
  type KeptApproval,
  type KeptChat,
  type Write,
} from '../contract/index.js';
import { fromLine, upsertLearning } from './learnings.js';
import {
  endsAfter,
  projector,
  type Row,
} from '../../../server/rpc/chats/contract/index.js';
import { chatsTable } from './table.js';

export { chatsTable } from './table.js';

const BUSY_TIMEOUT = 5_000;

const AGENT = 'agent';

const DATABASE = 'chats.db';

const SEQ = 9;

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
      const openedCache = new Map<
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
            const held = openedCache.get(plugin);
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
            openedCache.set(plugin, bound.layer);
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

      const allChats = (plugin: string) =>
        inTable(
          plugin,
          `The Chats of ${plugin} cannot be read`,
          every<ChatRow>((after) =>
            rows.chats.query('primary', { pk: {}, '>=': null }, afterOf(after)),
          ),
        ).pipe(Effect.map((found) => found.map(keptOf)));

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
        ends: number | null,
      ) =>
        Stream.unwrap(
          Effect.gen(function* () {
            const key = keyOf(plugin, chat);
            const live = yield* PubSub.subscribe(appended);
            const held = yield* chatNow(plugin, chat);
            if (held === null)
              return Stream.fail(
                new ChatsFailed({ message: `No Chat ${chat}` }),
              );
            const project = projector();
            const stored = yield* storedRows(plugin, chat, from);
            const last = from + stored.length - 1;
            const replayed = Stream.fromIterable(stored.flatMap(project));
            const later = Stream.fromSubscription(live).pipe(
              Stream.filter((item) => item.key === key && item.seq > last),
              Stream.flatMap((item) => Stream.fromIterable(project(item.row))),
            );
            return endsAfter(ends)(Stream.concat(replayed, later));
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

      const approvalWrite = (approval: KeptApproval) =>
        Effect.gen(function* () {
          const key = { chat: approval.chat, id: approval.id };
          if ((yield* rows.approvals.get(key)) === null)
            return yield* rows.approvals.tx.insert({ ...approval });
          const { id: _, chat: __, ...rest } = approval;
          return yield* rows.approvals.tx.update(key, rest);
        });

      const write = (
        plugin: string,
        chat: string,
        writes: ReadonlyArray<Write>,
      ) =>
        writing.withPermits(1)(
          Effect.gen(function* () {
            const held = yield* chatNow(plugin, chat);
            if (held === null)
              return yield* new ChatsFailed({ message: `No Chat ${chat}` });
            const published: Array<{
              readonly row: Row;
              readonly seq: number;
            }> = [];
            const approvals = new Map<string, KeptApproval>();
            let edit: ChatEdit = {};
            for (const each of writes) {
              if (each._tag === 'Approval')
                approvals.set(each.approval.id, { ...each.approval, chat });
              else if (each._tag === 'Row')
                edit = {
                  ...edit,
                  ...writtenOf({
                    ...each.edit,
                    updatedAt: each.edit.updatedAt ?? now(),
                  }),
                };
              else {
                const seq = held.events + published.length;
                published.push({ row: { id: seqOf(seq), ...each.event }, seq });
              }
            }
            const events = held.events + published.length;
            yield* inTable(
              plugin,
              `Chat ${chat} cannot be kept`,
              Effect.gen(function* () {
                const ops = [
                  ...(yield* Effect.forEach(published, ({ row }) =>
                    rows.events.tx.insert({ ...row, chat }),
                  )),
                  ...(yield* Effect.forEach(
                    [...approvals.values()],
                    approvalWrite,
                  )),
                  yield* rows.chats.tx.update(
                    { id: chat },
                    { ...edit, events },
                  ),
                ];
                yield* chatsTable.transact(ops);
              }),
            );
            for (const { row, seq } of published)
              yield* PubSub.publish(appended, {
                key: keyOf(plugin, chat),
                row,
                seq,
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
        kept: Effect.gen(function* () {
          const plugins = existsSync(options.plugins)
            ? readdirSync(options.plugins).filter(
                (plugin) =>
                  isPlugin(plugin) &&
                  existsSync(join(options.plugins, plugin, AGENT, DATABASE)),
              )
            : [];
          const found: Array<KeptChat> = [];
          for (const plugin of plugins)
            found.push(...(yield* allChats(plugin)));
          return found;
        }),
        chat: chatNow,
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
        events: (plugin, chat, { from, ends }) =>
          follow(plugin, chat, from, ends),
        create: (chat) =>
          inTable(
            chat.plugin,
            `Chat ${chat.id} cannot be kept`,
            rows.chats.insert(rowOf(chat)),
          ),
        write,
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
        work: (plugin, chat) =>
          Effect.flatMap(agentFolder(plugin), (folder) =>
            Effect.try({
              try: () => {
                const at = join(folder, 'work', chat);
                mkdirSync(at, { recursive: true, mode: 0o700 });
                return at;
              },
              catch: failed(`The work folder of ${plugin} cannot be made`),
            }),
          ),
      });
    }),
  );

export interface ChatsOptions {
  readonly plugins: string;
  readonly now?: () => number;
}
