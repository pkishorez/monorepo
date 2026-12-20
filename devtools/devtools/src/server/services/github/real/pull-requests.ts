import { Effect, Schema } from 'effect';

import {
  ChangesRefused,
  type PullRequest,
} from '../../../rpc/contract/index.js';
import type { Account } from './accounts.js';
import { gh } from './gh.js';

export const FIELDS =
  'number,title,author,headRefName,baseRefName,headRefOid,createdAt,isDraft,additions,deletions,url,assignees,reviewRequests';

const Login = Schema.Struct({ login: Schema.optionalKey(Schema.String) });

const Listed = Schema.Struct({
  number: Schema.Number,
  title: Schema.String,
  author: Schema.NullOr(Login),
  headRefName: Schema.String,
  baseRefName: Schema.String,
  headRefOid: Schema.String,
  createdAt: Schema.String,
  isDraft: Schema.Boolean,
  additions: Schema.Number,
  deletions: Schema.Number,
  url: Schema.String,
  assignees: Schema.Array(Login),
  reviewRequests: Schema.Array(Login),
});

const decode = Schema.decodeUnknownEffect(
  Schema.fromJsonString(Schema.Array(Listed)),
);

const pullRequestOf = (
  listed: typeof Listed.Type,
  login: string,
): PullRequest => ({
  number: listed.number,
  title: listed.title,
  author: listed.author?.login ?? '',
  head: listed.headRefName,
  base: listed.baseRefName,
  headOid: listed.headRefOid,
  createdAt: Date.parse(listed.createdAt),
  draft: listed.isDraft,
  added: listed.additions,
  removed: listed.deletions,
  url: listed.url,
  requested: listed.reviewRequests.some((one) => one.login === login),
  assigned: listed.assignees.some((one) => one.login === login),
  mine: listed.author?.login === login,
  changedSince: null,
});

export const pullRequestsIn = (json: string, login: string) =>
  decode(json).pipe(
    Effect.map((listed) =>
      listed
        .map((one) => pullRequestOf(one, login))
        .sort((one, other) => other.createdAt - one.createdAt),
    ),
    Effect.mapError(
      () =>
        new ChangesRefused({
          message: 'gh answered with something unexpected.',
        }),
    ),
  );

export const listed = (repository: string, account: Account) =>
  gh(
    [
      'pr',
      'list',
      '--repo',
      repository,
      '--state',
      'open',
      '--limit',
      '200',
      '--json',
      FIELDS,
    ],
    account.token,
  ).pipe(Effect.flatMap((json) => pullRequestsIn(json, account.name)));

export const viewed = (repository: string, number: number, account: Account) =>
  gh(
    ['pr', 'view', String(number), '--repo', repository, '--json', FIELDS],
    account.token,
  ).pipe(
    Effect.flatMap((json) => pullRequestsIn(`[${json}]`, account.name)),
    Effect.map((found) => found[0]!),
  );
