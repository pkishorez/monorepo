import { Effect } from 'effect';
import type { Entity } from '@kestack/std-toolkit/core';
import { DatabaseError, type QueryPage } from '@kestack/std-toolkit/db';
import {
  HARNESSES,
  type Harness,
  type Project,
  type Session,
} from '../../contract/index.ts';
import { type CodeTable, codeTable } from './table.ts';

export const stored = <A, E, R>(
  effect: Effect.Effect<A, E | DatabaseError, R>,
): Effect.Effect<A, Exclude<E, DatabaseError>, R> =>
  Effect.catchIf(
    effect,
    (error): error is DatabaseError => error instanceof DatabaseError,
    Effect.die,
  ) as Effect.Effect<A, Exclude<E, DatabaseError>, R>;

export type Read<T> = (
  after: Entity<T> | null,
) => Effect.Effect<QueryPage<Entity<T>>, never, CodeTable>;

type SessionPatch = Partial<Omit<Session, 'id'>>;

const pageAfter = <T>(after: Entity<T> | null) =>
  after === null ? {} : { after };

export const isLive = <T>({ meta }: Entity<T>) => meta._d !== true;

export const everyAfter = <T>(read: Read<T>, after: Entity<T> | null) =>
  Effect.gen(function* () {
    const found: Array<Entity<T>> = [];
    let cursor = after;
    while (true) {
      const { items, hasMore } = yield* read(cursor);
      found.push(...items);
      cursor = items.at(-1) ?? cursor;
      if (!hasMore || items.length === 0) return found;
    }
  });

const forward: Read<Session> = (after) =>
  stored(
    codeTable.sessions.query(
      'byUpdate',
      { pk: {}, '>=': null },
      pageAfter(after),
    ),
  );

const backward: Read<Session> = (before) =>
  stored(
    codeTable.sessions.query(
      'byUpdate',
      { pk: {}, '<=': null },
      pageAfter(before),
    ),
  );

const live = Effect.map(everyAfter(forward, null), (all) =>
  all.filter(isLive).map(({ value }) => value),
);

export const sessions = {
  after: forward,
  get: (id: string) =>
    Effect.map(stored(codeTable.sessions.get({ id })), (found) =>
      found !== null && isLive(found) ? found : null,
    ),
  all: live,
  active: Effect.map(live, (all) =>
    all.filter(({ settledAt }) => settledAt === null),
  ),
  newestFirst: (
    before: Entity<Session> | null,
    keep: (session: Session) => boolean,
    limit: number,
  ) =>
    Effect.gen(function* () {
      const found: Array<Entity<Session>> = [];
      let cursor = before;
      while (found.length < limit) {
        const { items, hasMore } = yield* backward(cursor);
        found.push(...items.filter((item) => isLive(item) && keep(item.value)));
        cursor = items.at(-1) ?? cursor;
        if (!hasMore || items.length === 0) break;
      }
      return found.slice(0, limit);
    }),
  insert: (session: Session) => stored(codeTable.sessions.insert(session)),
  update: (id: string, patch: SessionPatch) =>
    stored(codeTable.sessions.getAndUpdate({ id }, patch)),
  remove: (id: string) =>
    stored(codeTable.sessions.delete({ id })).pipe(Effect.asVoid),
};

const projectsAfter: Read<Project> = (after) =>
  stored(
    codeTable.projects.query(
      'byUpdate',
      { pk: {}, '>=': null },
      pageAfter(after),
    ),
  );

export const projects = {
  after: projectsAfter,
  get: (id: string) =>
    Effect.map(stored(codeTable.projects.get({ id })), (found) =>
      found !== null && isLive(found) ? found.value : null,
    ),
  all: Effect.map(everyAfter(projectsAfter, null), (all) => all.filter(isLive)),
  insert: (project: Project) => stored(codeTable.projects.insert(project)),
};

export const settings = {
  enabled: Effect.map(
    stored(
      codeTable.settings.query(
        'primary',
        { pk: {}, '>=': null },
        { limit: HARNESSES.length },
      ),
    ),
    ({ items }): ReadonlyArray<Harness> =>
      HARNESSES.filter((harness) =>
        items.some(({ value }) => value.harness === harness && value.enabled),
      ),
  ),
  setEnabled: (harness: Harness, enabled: boolean) =>
    stored(
      Effect.gen(function* () {
        const found = yield* codeTable.settings.get({ harness });
        if (found === null)
          return yield* codeTable.settings.insert({ harness, enabled });
        return yield* codeTable.settings.getAndUpdate({ harness }, { enabled });
      }),
    ).pipe(Effect.asVoid),
};
