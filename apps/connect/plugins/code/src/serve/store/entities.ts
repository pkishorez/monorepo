import { Effect, PubSub } from 'effect';
import type { Entity } from '@kestack/std-toolkit/core';
import type { DatabaseError, StdTableService } from '@kestack/std-toolkit/db';
import {
  HARNESSES,
  type Harness,
  type Project,
  type Session,
} from '../../plugin.ts';
import { everyAfter, feedOf } from './feed.ts';
import { codeTable } from './table.ts';

type Table = StdTableService<'code'>;

export type Run = <A, E>(
  effect: Effect.Effect<A, E | DatabaseError, Table>,
) => Effect.Effect<A, Exclude<E, DatabaseError>>;

type SessionPatch = Partial<Omit<Session, 'id'>>;

const pageAfter = <T>(after: Entity<T> | null) =>
  after === null ? {} : { after };

const isLive = <T>({ meta }: Entity<T>) => meta._d !== true;

export const openSessions = (run: Run) =>
  Effect.gen(function* () {
    const changed = yield* PubSub.unbounded<void>();
    const told = <A, E>(effect: Effect.Effect<A, E | DatabaseError, Table>) =>
      Effect.tap(run(effect), () => PubSub.publish(changed, undefined));
    const forward = (after: Entity<Session> | null) =>
      run(
        codeTable.sessions.query(
          'byUpdate',
          { pk: {}, '>=': null },
          pageAfter(after),
        ),
      );
    const backward = (before: Entity<Session> | null) =>
      run(
        codeTable.sessions.query(
          'byUpdate',
          { pk: {}, '<=': null },
          pageAfter(before),
        ),
      );
    return {
      changes: feedOf(forward, changed),
      get: (id: string) =>
        Effect.map(run(codeTable.sessions.get({ id })), (found) =>
          found !== null && isLive(found) ? found : null,
        ),
      all: Effect.map(everyAfter(forward, null), (all) =>
        all.filter(isLive).map(({ value }) => value),
      ),
      active: Effect.map(everyAfter(forward, null), (all) =>
        all
          .filter(isLive)
          .map(({ value }) => value)
          .filter(({ settledAt }) => settledAt === null),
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
            found.push(
              ...items.filter((item) => isLive(item) && keep(item.value)),
            );
            cursor = items.at(-1) ?? cursor;
            if (!hasMore || items.length === 0) break;
          }
          return found.slice(0, limit);
        }),
      insert: (session: Session) => told(codeTable.sessions.insert(session)),
      update: (id: string, patch: SessionPatch) =>
        told(codeTable.sessions.getAndUpdate({ id }, patch)),
      remove: (id: string) =>
        told(codeTable.sessions.delete({ id })).pipe(Effect.asVoid),
    };
  });

export const openProjects = (run: Run) =>
  Effect.gen(function* () {
    const changed = yield* PubSub.unbounded<void>();
    const forward = (after: Entity<Project> | null) =>
      run(
        codeTable.projects.query(
          'byUpdate',
          { pk: {}, '>=': null },
          pageAfter(after),
        ),
      );
    return {
      changes: feedOf(forward, changed),
      get: (id: string) =>
        Effect.map(run(codeTable.projects.get({ id })), (found) =>
          found !== null && isLive(found) ? found.value : null,
        ),
      all: Effect.map(everyAfter(forward, null), (all) => all.filter(isLive)),
      insert: (project: Project) =>
        Effect.tap(run(codeTable.projects.insert(project)), () =>
          PubSub.publish(changed, undefined),
        ),
    };
  });

export const openSettings = (run: Run) => ({
  enabled: Effect.map(
    run(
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
    run(
      Effect.gen(function* () {
        const found = yield* codeTable.settings.get({ harness });
        if (found === null)
          return yield* codeTable.settings.insert({ harness, enabled });
        return yield* codeTable.settings.getAndUpdate({ harness }, { enabled });
      }),
    ).pipe(Effect.asVoid),
});
