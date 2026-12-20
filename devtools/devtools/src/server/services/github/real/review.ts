import { Effect } from 'effect';

import type { Verdict } from '../../../rpc/contract/index.js';
import type { Gh } from './gh.js';

const FLAGS: Readonly<Record<Verdict, string>> = {
  approved: '--approve',
  'changes-requested': '--request-changes',
  commented: '--comment',
};

export const reviewArgsOf = (
  repository: string,
  number: number,
  verdict: Verdict,
  body: string,
) => [
  'pr',
  'review',
  String(number),
  '--repo',
  repository,
  FLAGS[verdict],
  ...(body === '' ? [] : ['--body-file', '-']),
];

export const reviewed = (
  run: Gh,
  repository: string,
  number: number,
  verdict: Verdict,
  body: string,
  token: string,
) =>
  Effect.asVoid(
    run(
      reviewArgsOf(repository, number, verdict, body),
      token,
      body === '' ? undefined : body,
    ),
  );
