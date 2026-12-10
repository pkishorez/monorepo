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

type Table = StdTableService<typeof botTable.logicalName>;

const query = (
  entity: { readonly query: (...args: ReadonlyArray<any>) => any },
  pk: object,
) =>
  every((after) =>
    entity.query(
      'primary',
      { pk, '>=': null },
      after === undefined ? {} : { after },
    ),
  ) as Effect.Effect<ReadonlyArray<unknown>, unknown, Table>;

export const readAll = Effect.gen(function* () {
  const bots = (yield* query(botTable.bots, {})) as ReadonlyArray<BotStored>;
  const sessions = (yield* query(
    botTable.sessions,
    {},
  )) as ReadonlyArray<SessionStored>;
  const approvals = (yield* query(
    botTable.approvals,
    {},
  )) as ReadonlyArray<ApprovalStored>;
  const settings = yield* botTable.settings.get({ id: SETTINGS });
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

export const putBot = (bot: BotStored) =>
  Effect.gen(function* () {
    const found = yield* botTable.bots.get({ id: bot.id });
    if (found === null) yield* botTable.bots.insert(bot);
    else yield* botTable.bots.getAndUpdate({ id: bot.id }, without(bot));
    return bot;
  }).pipe(Effect.orDie);

export const putSession = (session: SessionStored) =>
  Effect.gen(function* () {
    const found = yield* botTable.sessions.get({ id: session.id });
    if (found === null) yield* botTable.sessions.insert(session);
    else
      yield* botTable.sessions.getAndUpdate(
        { id: session.id },
        without(session),
      );
    return session;
  }).pipe(Effect.orDie);

export const putApproval = (approval: ApprovalStored) =>
  Effect.gen(function* () {
    const found = yield* botTable.approvals.get({ id: approval.id });
    if (found === null) yield* botTable.approvals.insert(approval);
    else
      yield* botTable.approvals.getAndUpdate(
        { id: approval.id },
        without(approval),
      );
    return approval;
  }).pipe(Effect.orDie);

export const approvalNow = (id: string) =>
  Effect.map(botTable.approvals.get({ id }), (found) =>
    found === null || found.meta._d === true
      ? null
      : (found.value as ApprovalStored),
  ).pipe(Effect.orDie);

export const sessionNow = (id: string) =>
  Effect.map(botTable.sessions.get({ id }), (found) =>
    found === null || found.meta._d === true
      ? null
      : (found.value as SessionStored),
  ).pipe(Effect.orDie);

export const botNow = (id: string) =>
  Effect.map(botTable.bots.get({ id }), (found) =>
    found === null || found.meta._d === true
      ? null
      : (found.value as BotStored),
  ).pipe(Effect.orDie);

export const approvalsOf = (session: string) =>
  Effect.map(query(botTable.approvals, {}), (rows) =>
    (rows as ReadonlyArray<ApprovalStored>).filter(
      (row) => row.session === session,
    ),
  ).pipe(Effect.orDie);

export const putFavourites = (favourites: ReadonlyArray<string>) =>
  Effect.gen(function* () {
    const found = yield* botTable.settings.get({ id: SETTINGS });
    if (found === null)
      yield* botTable.settings.insert({ id: SETTINGS, favourites });
    else
      yield* botTable.settings.getAndUpdate({ id: SETTINGS }, { favourites });
    return favourites;
  }).pipe(Effect.orDie);

export const seqOf = (index: number) => String(index).padStart(SEQ, '0');

export const putEntry = (entry: EntryStored) =>
  Effect.asVoid(botTable.entries.insert(entry)).pipe(Effect.orDie);

export const entriesAfter = (session: string, after: number) =>
  Effect.map(query(botTable.entries, { session }), (rows) =>
    (rows as ReadonlyArray<EntryStored>).filter((row) => row.id > seqOf(after)),
  ).pipe(Effect.orDie);

export const removeAll = (bot: string) =>
  Effect.gen(function* () {
    const all = yield* readAll;
    for (const approval of all.approvals.filter((row) => row.bot === bot))
      yield* botTable.approvals.delete({ id: approval.id });
    for (const session of all.sessions.filter((row) => row.bot === bot))
      yield* botTable.sessions.delete({ id: session.id });
    yield* botTable.bots.delete({ id: bot });
  }).pipe(Effect.orDie);
