import { Schema } from 'effect';
import { Route, Router } from '@kestack/kabuki/routing';
import type { Source } from '../server/rpc/contract/index.js';

export const routes = Router.define(
  {
    Home: Route.at('/'),
    FakeApps: Route.at('/fake-apps'),
    FakeApp: Route.at('/fake-apps/:id'),
    Tab: Route.at('/tabs/:name'),
    Project: Route.at('/projects/:id', {
      children: {
        Review: Route.at('/review', {
          query: {
            pr: Schema.optionalKey(Schema.FiniteFromString),
            worktree: Schema.optionalKey(Schema.String),
            base: Schema.optionalKey(Schema.String),
            head: Schema.optionalKey(Schema.String),
          },
        }),
      },
    }),
  },
  { base: import.meta.env.BASE_URL.replace(/\/$/, '') },
);

export interface ReviewQuery {
  readonly pr?: number;
  readonly worktree?: string;
  readonly base?: string;
  readonly head?: string;
}

export const sourceOf = (query: ReviewQuery): Source | null =>
  query.pr !== undefined
    ? { _tag: 'PullRequest', number: query.pr }
    : query.worktree !== undefined
      ? { _tag: 'Uncommitted', worktree: query.worktree }
      : query.base !== undefined && query.head !== undefined
        ? { _tag: 'Compare', base: query.base, head: query.head }
        : null;

export const queryOf = (source: Source): ReviewQuery =>
  source._tag === 'PullRequest'
    ? { pr: source.number }
    : source._tag === 'Uncommitted'
      ? { worktree: source.worktree }
      : { base: source.base, head: source.head };

export const reviewOf = (project: string, source: Source) =>
  routes.Project.Review({ id: project, ...queryOf(source) });
