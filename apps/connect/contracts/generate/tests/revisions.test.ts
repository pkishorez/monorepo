import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { captureContract } from '@kestack/rpc-toolkit/snapshot';
import { describe, expect, it } from 'vitest';
import { AboutCall } from '../../about/index.ts';
import { nextContracts } from '../revisions.ts';
import type { Contract, Revision } from '../schema.ts';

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

const newest = ({ revisions }: Contract): Revision => revisions[0]!;
const numbers = ({ revisions }: Contract) =>
  revisions.map(({ revision }) => revision);

describe('a revision', () => {
  it('starts at 1, and leaves out the call every contract shares', () => {
    expect(first.revisions).toEqual([
      {
        revision: 1,
        calls: ['Report', 'Setup'],
        deprecated: [],
        changes: { added: ['Report', 'Setup'] },
      },
    ]);
  });

  it('is not needed when nothing changed', () => {
    expect(next(first, {}).revisions).toEqual(first.revisions);
  });

  it('is added for a new call', () => {
    const added = next(first, { calls: calls(Setup, Report, Notify) });
    expect(numbers(added)).toEqual([2, 1]);
    expect(newest(added)).toEqual({
      revision: 2,
      calls: ['Notify', 'Report', 'Setup'],
      deprecated: [],
      changes: { added: ['Notify'] },
    });
  });

  it('is added for a safe change inside a call', () => {
    const changed = next(first, { calls: calls(Setup, ReportWithNote) });
    expect(newest(changed).changes).toEqual({ changed: ['Report'] });
  });

  it('is added when a call is deprecated', () => {
    expect(newest(second)).toEqual({
      revision: 2,
      calls: ['ReportCrash', 'Setup'],
      deprecated: ['Report'],
      changes: { added: ['ReportCrash'], deprecated: ['Report'] },
    });
  });

  it('is one for everything since production, and goes when that is undone', () => {
    const added = next(first, { calls: calls(Setup, Report, Notify) });
    const more = next(first, {
      calls: calls(Setup, ReportWithNote, Notify),
      revisions: added.revisions,
    });
    expect(numbers(more)).toEqual([2, 1]);
    expect(newest(more).changes).toEqual({
      added: ['Notify'],
      changed: ['Report'],
    });
    expect(next(first, { revisions: more.revisions }).revisions).toEqual(
      first.revisions,
    );
  });

  it('counts after what others shipped meanwhile', () => {
    const theirs = next(first, { calls: calls(Setup, Report, Notify) });
    const mine = next(first, { calls: calls(Setup, Report, ReportCrash) });
    const merged = next(theirs, {
      calls: calls(Setup, Report, Notify, ReportCrash),
      revisions: mine.revisions,
    });
    expect(numbers(merged)).toEqual([3, 2, 1]);
    expect(newest(merged).changes).toEqual({ added: ['ReportCrash'] });
  });

  it('is put back when it was edited after it shipped', () => {
    const edited = first.revisions.map((entry) => ({ ...entry, calls: [] }));
    expect(next(first, { revisions: edited }).revisions).toEqual(
      first.revisions,
    );
  });

  it('moves no other contract', () => {
    const other = 'connect-ui/for-app-ui';
    const both = nextContracts({
      production: { [NAME]: first, [other]: first },
      here: {
        [NAME]: contract({ calls: calls(Setup, Report, Notify) }),
        [other]: contract({}),
      },
    });
    expect(numbers(both[NAME]!)).toEqual([2, 1]);
    expect(numbers(both[other]!)).toEqual([1]);
  });
});

describe('refused', () => {
  it.each<[string, Contract, Partial<Contract>, string]>([
    [
      'a call deleted',
      first,
      { calls: calls(Setup) },
      'Report must be answered for ever. Move it to deprecated.ts',
    ],
    [
      'a call broken',
      first,
      { calls: calls(Setup, ReportWithCode) },
      'Report.payload.code: a new required field. Add a new call instead, and move Report to deprecated.ts',
    ],
    [
      'a call changed as it is deprecated',
      first,
      { calls: calls(Setup), deprecated: deprecatedCalls(ReportWithNote) },
      'Report must move to deprecated.ts exactly as it was',
    ],
    [
      'a deprecated call changed',
      second,
      { ...deprecating, deprecated: deprecatedCalls(ReportWithNote) },
      'Report is deprecated and must stay exactly as it was',
    ],
    [
      'a deprecated call brought back',
      second,
      { calls: calls(Setup, ReportCrash, Report) },
      'Report is deprecated and cannot come back',
    ],
    [
      'a deprecated call deleted',
      second,
      { calls: calls(Setup, ReportCrash) },
      'Report must be answered for ever. Put it back',
    ],
    [
      'a call that cannot say no',
      first,
      { calls: calls(Setup, Report, NotifySilently) },
      'Notify cannot say no. Give it the error Refused',
    ],
    [
      'a new address',
      first,
      { address: '/rpc/v2' },
      'The address cannot change from /rpc to /rpc/v2',
    ],
    [
      'a call deprecated before it shipped',
      first,
      { deprecated: deprecatedCalls(Notify) },
      'Notify was never in production. Delete it from deprecated.ts',
    ],
    [
      'a call in both files',
      first,
      { deprecated: deprecatedCalls(Report) },
      'Report is in both contract.ts and deprecated.ts',
    ],
  ])('%s', (_, production, here, message) => {
    expect(() => next(production, here)).toThrow(`${NAME}: ${message}`);
  });

  it('a contract gone from src/', () => {
    expect(() =>
      nextContracts({ production: { [NAME]: first }, here: {} }),
    ).toThrow(`${NAME}: it is in production, and gone from src/`);
  });

  it('and every problem is told at once', () => {
    expect(() =>
      next(first, { calls: calls(Setup), address: '/rpc/v2' }),
    ).toThrow(/address cannot change[\s\S]*Report must be answered/);
  });
});

describe('before the first production deploy', () => {
  it('stays at revision 1, whatever changes', () => {
    const changed = next(null, {
      calls: calls(Setup),
      revisions: first.revisions,
    });
    expect(numbers(changed)).toEqual([1]);
    expect(newest(changed).changes).toEqual({ added: ['Setup'] });
  });

  it('has nothing to deprecate', () => {
    expect(() => next(null, { deprecated: deprecatedCalls(Notify) })).toThrow(
      'Notify was never in production',
    );
  });

  it('stops when the tag is missing but revisions went on', () => {
    expect(() => next(null, { revisions: second.revisions })).toThrow(
      'The production Git tag was not found',
    );
  });
});
