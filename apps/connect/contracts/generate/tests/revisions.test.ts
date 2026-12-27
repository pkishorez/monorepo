import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { captureContract } from '@kestack/rpc-toolkit/snapshot';
import { describe, expect, it } from 'vitest';
import { AboutCall } from '../../about/index.ts';
import { nextContracts } from '../revisions.ts';
import type { Contract } from '../schema.ts';

const NAME = 'connect-server/for-app-server';

const error = Schema.Struct({ why: Schema.String });
const Setup = Rpc.make('Setup', { success: Schema.String, error });
const Report = Rpc.make('Report', { payload: { why: Schema.String }, error });
const ReportCrash = Rpc.make('ReportCrash', { error });
const Notify = Rpc.make('Notify', { error });
const NotifySilently = Rpc.make('Notify');
const ReportWithNote = Rpc.make('Report', {
  payload: { why: Schema.String, note: Schema.optionalKey(Schema.String) },
  error,
});
const ReportWithCode = Rpc.make('Report', {
  payload: { why: Schema.String, code: Schema.Finite },
  error,
});

const calls = (...rpcs: readonly Rpc.Any[]) =>
  captureContract(RpcGroup.make(AboutCall, ...rpcs));
const deprecatedCalls = (...rpcs: readonly Rpc.Any[]) =>
  captureContract(RpcGroup.make(...rpcs));

const contract = (given: Partial<Contract>): Contract => ({
  address: '/rpc',
  calls: calls(Setup, Report),
  deprecated: {},
  revisions: [],
  ...given,
});

const next = (production: Contract | null, here: Partial<Contract>) =>
  nextContracts({
    production: production === null ? null : { [NAME]: production },
    here: { [NAME]: contract(here) },
  })[NAME]!;

const first = next(null, {});
const deprecating = {
  calls: calls(Setup, ReportCrash),
  deprecated: deprecatedCalls(Report),
};
const second = next(first, deprecating);

const newest = ({ revisions }: Contract) => ({
  revision: revisions[0]?.revision,
  ...revisions[0]?.changes,
});
const numbers = ({ revisions }: Contract) =>
  revisions.map(({ revision }) => revision);

const REFUSED = 'refused';

type Row = [
  since: string,
  production: Contract | null,
  here: Partial<Contract>,
  outcome:
    | { readonly revision: number; readonly [change: string]: unknown }
    | typeof REFUSED,
  why?: string,
];

const both = calls(Setup, Report, Notify);

describe('what a change since production does', () => {
  it.each<Row>([
    ['nothing', first, {}, { revision: 1, added: ['Report', 'Setup'] }],
    ['a new call', first, { calls: both }, { revision: 2, added: ['Notify'] }],
    [
      'a new field that may be left out',
      first,
      { calls: calls(Setup, ReportWithNote) },
      { revision: 2, changed: ['Report'] },
    ],
    [
      'an old call deprecated, and one to use instead',
      first,
      deprecating,
      { revision: 2, added: ['ReportCrash'], deprecated: ['Report'] },
    ],
    [
      'several of these',
      first,
      { calls: calls(Setup, ReportWithNote, Notify) },
      { revision: 2, added: ['Notify'], changed: ['Report'] },
    ],
    [
      'one more after what others shipped meanwhile',
      next(first, { calls: both }),
      { calls: calls(Setup, Report, Notify, ReportCrash) },
      { revision: 3, added: ['ReportCrash'] },
    ],
    [
      'anything, before the first deploy',
      null,
      { calls: calls(Setup), revisions: first.revisions },
      { revision: 1, added: ['Setup'] },
    ],
    [
      'a call deleted',
      first,
      { calls: calls(Setup) },
      REFUSED,
      'Report must be answered for ever. Move it to deprecated.ts',
    ],
    [
      'a new field that must be sent',
      first,
      { calls: calls(Setup, ReportWithCode) },
      REFUSED,
      'Report.payload.code: a new required field. Add a new call instead, and move Report to deprecated.ts',
    ],
    [
      'a call changed as it is deprecated',
      first,
      { calls: calls(Setup), deprecated: deprecatedCalls(ReportWithNote) },
      REFUSED,
      'Report must move to deprecated.ts exactly as it was',
    ],
    [
      'a deprecated call changed',
      second,
      { ...deprecating, deprecated: deprecatedCalls(ReportWithNote) },
      REFUSED,
      'Report is deprecated and must stay exactly as it was',
    ],
    [
      'a deprecated call brought back',
      second,
      { calls: calls(Setup, ReportCrash, Report) },
      REFUSED,
      'Report is deprecated and cannot come back',
    ],
    [
      'a deprecated call deleted',
      second,
      { calls: calls(Setup, ReportCrash) },
      REFUSED,
      'Report must be answered for ever. Put it back',
    ],
    [
      'a call that cannot say no',
      first,
      { calls: calls(Setup, Report, NotifySilently) },
      REFUSED,
      'Notify cannot say no. Give it the error Refused',
    ],
    [
      'a new address',
      first,
      { address: '/rpc/v2' },
      REFUSED,
      'The address cannot change from /rpc to /rpc/v2',
    ],
    [
      'a call deprecated before it shipped',
      first,
      { deprecated: deprecatedCalls(Notify) },
      REFUSED,
      'Notify was never in production. Delete it from deprecated.ts',
    ],
    [
      'a call deprecated before the first deploy',
      null,
      { deprecated: deprecatedCalls(Notify) },
      REFUSED,
      'Notify was never in production',
    ],
    [
      'a call in both files',
      first,
      { deprecated: deprecatedCalls(Report) },
      REFUSED,
      'Report is in both contract.ts and deprecated.ts',
    ],
    [
      'revisions that went on, with the production tag missing',
      null,
      { revisions: second.revisions },
      REFUSED,
      'The production Git tag was not found',
    ],
  ])('%s', (_, production, here, outcome, why) => {
    if (outcome === REFUSED) expect(() => next(production, here)).toThrow(why);
    else expect(newest(next(production, here))).toEqual(outcome);
  });

  it('is refused when a contract is gone, and tells every problem at once', () => {
    expect(() =>
      nextContracts({ production: { [NAME]: first }, here: {} }),
    ).toThrow(`${NAME}: it is in production, and gone from src/`);
    expect(() =>
      next(first, { calls: calls(Setup), address: '/rpc/v2' }),
    ).toThrow(/address cannot change[\s\S]*Report must be answered/);
  });
});

describe('a revision', () => {
  it('is one for everything since production, and goes when that is undone', () => {
    const { revisions } = next(first, { calls: both });
    const more = next(first, {
      calls: calls(Setup, ReportWithNote, Notify),
      revisions,
    });
    expect(numbers(more)).toEqual([2, 1]);
    expect(next(first, { revisions: more.revisions })).toEqual(first);
  });

  it('is put back when it was edited after it shipped', () => {
    const revisions = first.revisions.map((one) => ({ ...one, calls: [] }));
    expect(next(first, { revisions })).toEqual(first);
  });

  it('moves no other contract', () => {
    const other = 'connect-ui/for-app-ui';
    const all = nextContracts({
      production: { [NAME]: first, [other]: first },
      here: { [NAME]: contract({ calls: both }), [other]: contract({}) },
    });
    expect(numbers(all[NAME]!)).toEqual([2, 1]);
    expect(numbers(all[other]!)).toEqual([1]);
  });
});
