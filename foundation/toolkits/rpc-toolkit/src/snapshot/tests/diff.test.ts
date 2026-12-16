import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { describe, expect, it } from 'vitest';
import {
  captureContract,
  diffContract,
  openUnion,
  renderContractChanges,
} from '../index.ts';

const Added = Schema.TaggedStruct('Added', { id: Schema.String });
const Gone = Schema.TaggedStruct('Gone', { id: Schema.String });
const Moved = Schema.TaggedStruct('Moved', { id: Schema.String });

class Missing extends Schema.TaggedError<Missing>()('Missing', {}) {}
class Locked extends Schema.TaggedError<Locked>()('Locked', {}) {}

const call = (options: {
  readonly payload?: Schema.Struct.Fields;
  readonly success?: Schema.Top;
  readonly error?: Schema.Top;
  readonly stream?: true;
}) => RpcGroup.make(Rpc.make('call', options as never));

const impacts = (
  before: RpcGroup.RpcGroup<any>,
  after: RpcGroup.RpcGroup<any>,
) =>
  diffContract(captureContract(before), captureContract(after)).map(
    ({ impact, path, reason }) => ({ impact, path: path.join('.'), reason }),
  );

const base = call({ payload: { id: Schema.String }, success: Schema.String });

describe('quiet', () => {
  it('a new call', () => {
    expect(impacts(base, base.add(Rpc.make('other')))).toEqual([
      { impact: 'quiet', path: '', reason: 'a new call' },
    ]);
  });

  it('a new optional field in a payload', () => {
    expect(
      impacts(
        base,
        call({
          payload: {
            id: Schema.String,
            note: Schema.optionalKey(Schema.String),
          },
          success: Schema.String,
        }),
      ),
    ).toEqual([
      { impact: 'quiet', path: 'payload.note', reason: 'a new optional field' },
    ]);
  });

  it('a new optional field in a success', () => {
    expect(
      impacts(
        call({ success: Schema.Struct({ id: Schema.String }) }),
        call({
          success: Schema.Struct({
            id: Schema.String,
            note: Schema.optionalKey(Schema.String),
          }),
        }),
      ),
    ).toEqual([
      { impact: 'quiet', path: 'success.note', reason: 'a new optional field' },
    ]);
  });

  it('a new member of a union marked open', () => {
    expect(
      impacts(
        call({ success: Schema.Union([Added, Gone]).annotate(openUnion) }),
        call({
          success: Schema.Union([Added, Gone, Moved]).annotate(openUnion),
        }),
      ),
    ).toEqual([
      {
        impact: 'quiet',
        path: 'success.Moved',
        reason: 'a new member of an open union',
      },
    ]);
  });

  it('nothing, when only the order of members changes', () => {
    expect(
      impacts(
        call({ success: Schema.Union([Added, Gone]) }),
        call({ success: Schema.Union([Gone, Added]) }),
      ),
    ).toEqual([]);
  });
});

describe('breaking', () => {
  const breaks = (
    before: RpcGroup.RpcGroup<any>,
    after: RpcGroup.RpcGroup<any>,
  ) =>
    impacts(before, after).map(({ impact, reason }) => `${impact}: ${reason}`);

  it('a removed call', () => {
    expect(breaks(base.add(Rpc.make('other')), base)).toEqual([
      'breaking: the call was removed',
    ]);
  });

  it('a renamed call', () => {
    expect(
      breaks(RpcGroup.make(Rpc.make('old')), RpcGroup.make(Rpc.make('new'))),
    ).toEqual(['quiet: a new call', 'breaking: the call was removed']);
  });

  it('unary to stream, and back', () => {
    const stream = call({
      payload: { id: Schema.String },
      success: Schema.String,
      stream: true,
    });
    expect(breaks(base, stream)).toEqual([
      'breaking: it changed from unary to stream',
    ]);
    expect(breaks(stream, base)).toEqual([
      'breaking: it changed from stream to unary',
    ]);
  });

  it('a removed field', () => {
    expect(breaks(base, call({ success: Schema.String }))).toEqual([
      'breaking: it no longer carries a value',
    ]);
    expect(
      breaks(
        call({ payload: { id: Schema.String, note: Schema.String } }),
        call({ payload: { id: Schema.String } }),
      ),
    ).toEqual(['breaking: a field was removed']);
  });

  it('a renamed field', () => {
    expect(
      breaks(
        base,
        call({ payload: { key: Schema.String }, success: Schema.String }),
      ),
    ).toEqual([
      'breaking: a field was removed',
      'breaking: a new required field',
    ]);
  });

  it('a new required field', () => {
    expect(
      breaks(
        base,
        call({
          payload: { id: Schema.String, note: Schema.String },
          success: Schema.String,
        }),
      ),
    ).toEqual(['breaking: a new required field']);
  });

  it('an optional field made required', () => {
    expect(
      breaks(
        call({ payload: { id: Schema.optionalKey(Schema.String) } }),
        call({ payload: { id: Schema.String } }),
      ),
    ).toEqual(['breaking: an optional field became required']);
  });

  it('a changed type', () => {
    expect(
      breaks(
        base,
        call({ payload: { id: Schema.Finite }, success: Schema.String }),
      ),
    ).toEqual(['breaking: the type changed from string to number']);
  });

  it('a check added, and a check removed', () => {
    const checked = call({
      payload: { id: Schema.String.check(Schema.isMaxLength(9)) },
      success: Schema.String,
    });
    expect(breaks(base, checked)).toEqual(['breaking: a check changed']);
    expect(breaks(checked, base)).toEqual(['breaking: a check changed']);
  });

  it('a new member of a closed union', () => {
    expect(
      breaks(
        call({ success: Schema.Union([Added, Gone]) }),
        call({ success: Schema.Union([Added, Gone, Moved]) }),
      ),
    ).toEqual(['breaking: a new member of a closed union']);
  });

  it('a new error, even in an open union', () => {
    expect(
      breaks(
        call({ error: Schema.Union([Missing]).annotate(openUnion) }),
        call({ error: Schema.Union([Missing, Locked]).annotate(openUnion) }),
      ),
    ).toEqual(['breaking: its errors changed']);
  });
});

describe('renderContractChanges', () => {
  it('writes one line per change', () => {
    expect(
      renderContractChanges([
        {
          impact: 'breaking',
          rpc: 'call',
          path: ['payload', 'id'],
          reason: 'a field was removed',
        },
        { impact: 'quiet', rpc: 'other', path: [], reason: 'a new call' },
      ]),
    ).toBe(
      'breaking  call payload.id: a field was removed\nquiet     other: a new call',
    );
  });
});
