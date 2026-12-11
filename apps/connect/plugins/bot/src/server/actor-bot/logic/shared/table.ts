import { Effect } from 'effect';
import type { StdTableService } from '@kestack/std-toolkit/db';
import {
  type ApprovalStored,
  type BotStored,
  botTable,
  type EntryStored,
  type SessionStored,
} from '../../../../tables.ts';

const SETTINGS = 'settings';

const SEQ = 9;

type Live<A> = { readonly value: A; readonly meta: { readonly _d?: boolean } };

const kept = <A>(rows: ReadonlyArray<Live<A>>) =>
  rows.filter(({ meta }) => meta._d !== true).map(({ value }) => value);

const every = <A>(
  page: (
    after: Live<A> | undefined,
  ) => Effect.Effect<
    { readonly items: ReadonlyArray<Live<A>>; readonly hasMore: boolean },
    unknown,
    any
  >,
) =>
  Effect.gen(function* () {
    const found: Array<Live<A>> = [];
    let after: Live<A> | undefined;
    while (true) {
      const { items, hasMore } = yield* page(after);
      found.push(...items);
      after = items.at(-1);
      if (!hasMore || after === undefined) break;
    }
    return kept(found);
  });

type Table = StdTableService<typeof botTable.meta.logicalName>;

const query = (
  entity: { readonly query: (...args: ReadonlyArray<any>) => any },
  pk: object,
  from: object | null = null,
) =>
  every((after) =>
    entity.query(
      'primary',
      { pk, '>=': from },
      after === undefined ? {} : { after },
    ),
  ) as Effect.Effect<ReadonlyArray<unknown>, unknown, Table>;

export const approvalsOf = (session: string) =>
  (
    query(botTable.entities.approvals, { session }) as Effect.Effect<
      ReadonlyArray<ApprovalStored>,
      unknown,
      Table
    >
  ).pipe(Effect.orDie);

export const readAll = Effect.gen(function* () {
  const bots = (yield* query(
    botTable.entities.bots,
    {},
  )) as ReadonlyArray<BotStored>;
  const sessions = (yield* query(
    botTable.entities.sessions,
    {},
  )) as ReadonlyArray<SessionStored>;
  const approvals = (yield* Effect.forEach(sessions, ({ id }) =>
    approvalsOf(id),
  )).flat();
  const settings = yield* botTable.entities.settings.get({ id: SETTINGS });
  const favourites =
    settings === null || settings.meta._d === true
      ? []
      : settings.value.favourites;
  return { bots, sessions, approvals, favourites };
}).pipe(Effect.orDie);

const without = <A extends { readonly id: string }>(row: A) => {
  const { id: _, ...rest } = row;
  return rest;
};

export const addBot = (bot: BotStored) =>
  Effect.asVoid(botTable.entities.bots.insert(bot)).pipe(Effect.orDie);

export const editBot = (
  id: string,
  edit: Partial<Omit<BotStored, 'id' | 'createdAt'>>,
) =>
  Effect.map(
    botTable.entities.bots.getAndUpdate({ id }, edit),
    ({ value }) => value as BotStored,
  ).pipe(Effect.orDie);

export const putSession = (session: SessionStored) =>
  Effect.gen(function* () {
    const found = yield* botTable.entities.sessions.get({ id: session.id });
    if (found === null) yield* botTable.entities.sessions.insert(session);
    else
      yield* botTable.entities.sessions.getAndUpdate(
        { id: session.id },
        without(session),
      );
    return session;
  }).pipe(Effect.orDie);

export const putApproval = (approval: ApprovalStored) =>
  Effect.gen(function* () {
    const key = { session: approval.session, id: approval.id };
    const found = yield* botTable.entities.approvals.get(key);
    if (found === null) yield* botTable.entities.approvals.insert(approval);
    else {
      const { session: _, ...rest } = without(approval);
      yield* botTable.entities.approvals.getAndUpdate(key, rest);
    }
    return approval;
  }).pipe(Effect.orDie);

export const approvalNow = (session: string, id: string) =>
  Effect.map(botTable.entities.approvals.get({ session, id }), (found) =>
    found === null || found.meta._d === true
      ? null
      : (found.value as ApprovalStored),
  ).pipe(Effect.orDie);

export const sessionNow = (id: string) =>
  Effect.map(botTable.entities.sessions.get({ id }), (found) =>
    found === null || found.meta._d === true
      ? null
      : (found.value as SessionStored),
  ).pipe(Effect.orDie);

export const botNow = (id: string) =>
  Effect.map(botTable.entities.bots.get({ id }), (found) =>
    found === null || found.meta._d === true
      ? null
      : (found.value as BotStored),
  ).pipe(Effect.orDie);

export const putFavourites = (favourites: ReadonlyArray<string>) =>
  Effect.gen(function* () {
    const found = yield* botTable.entities.settings.get({ id: SETTINGS });
    if (found === null)
      yield* botTable.entities.settings.insert({ id: SETTINGS, favourites });
    else
      yield* botTable.entities.settings.getAndUpdate(
        { id: SETTINGS },
        { favourites },
      );
    return favourites;
  }).pipe(Effect.orDie);

export const seqOf = (index: number) => String(index).padStart(SEQ, '0');

export const putEntry = (entry: EntryStored) =>
  Effect.asVoid(botTable.entities.entries.insert(entry)).pipe(Effect.orDie);

export const entriesAfter = (session: string, after: number) =>
  (
    query(
      botTable.entities.entries,
      { session },
      { id: seqOf(after + 1) },
    ) as Effect.Effect<ReadonlyArray<EntryStored>, unknown, Table>
  ).pipe(Effect.orDie);

export const startScheduled = (
  session: SessionStored,
  bot: string,
  ranFor: number,
) =>
  Effect.gen(function* () {
    yield* botTable.transact([
      yield* botTable.entities.sessions.tx.insert(session),
      yield* botTable.entities.bots.tx.update({ id: bot }, { ranFor }),
    ]);
  }).pipe(Effect.orDie);

export const removeAll = (bot: string) =>
  Effect.gen(function* () {
    const all = yield* readAll;
    yield* botTable.entities.bots.delete({ id: bot });
    for (const { id: session } of all.sessions.filter(
      (row) => row.bot === bot,
    )) {
      for (const { id } of yield* approvalsOf(session))
        yield* botTable.entities.approvals.delete({ session, id });
      for (const { id } of yield* entriesAfter(session, -1))
        yield* botTable.entities.entries.delete({ session, id });
      yield* botTable.entities.sessions.delete({ id: session });
    }
  }).pipe(Effect.orDie);
