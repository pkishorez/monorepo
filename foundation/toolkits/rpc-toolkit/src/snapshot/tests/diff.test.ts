import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { describe, expect, it } from 'vitest';
import { checkAnnotation } from '@kestack/std-toolkit/eschema';
import { captureContract, diffContract } from '../index.ts';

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

  it('a change inside one of two choices with the same tag', () => {
    const One = Schema.Struct({
      _tag: Schema.Literal('Same'),
      one: Schema.String,
    });
    const Two = Schema.Struct({
      _tag: Schema.Literal('Same'),
      two: Schema.String,
    });
    const Changed = Schema.Struct({
      _tag: Schema.Literal('Same'),
      one: Schema.Finite,
    });
    expect(
      breaks(
        call({ success: Schema.Union([One, Two]) }),
        call({ success: Schema.Union([Changed, Two]) }),
      ),
    ).toContain('breaking: a new choice');
  });
});

describe('a choice', () => {
  const two = Schema.Union([Added, Gone]);
  const three = Schema.Union([Added, Gone, Moved]);

  it('breaks when an answer gains it, and not when an answer loses it', () => {
    const fewer = call({ success: two });
    const more = call({ success: three });
    expect(impacts(fewer, more)).toEqual([
      { impact: 'breaking', path: 'success.Moved', reason: 'a new choice' },
    ]);
    expect(impacts(more, fewer)).toEqual([
      {
        impact: 'quiet',
        path: 'success.Moved',
        reason: 'a choice was removed',
      },
    ]);
  });

  it('is named by its value when it is a plain value', () => {
    const fewer = call({ success: Schema.Literals(['on', 'off']) });
    const more = call({ success: Schema.Literals(['on', 'off', 'away']) });
    expect(impacts(fewer, more)).toEqual([
      { impact: 'breaking', path: 'success."away"', reason: 'a new choice' },
    ]);
  });

  it('is the other way round in what a client sends', () => {
    const fewer = call({ payload: { event: two } });
    const more = call({ payload: { event: three } });
    expect(impacts(fewer, more)).toEqual([
      { impact: 'quiet', path: 'payload.event.Moved', reason: 'a new choice' },
    ]);
    expect(impacts(more, fewer)).toEqual([
      {
        impact: 'breaking',
        path: 'payload.event.Moved',
        reason: 'a choice was removed',
      },
    ]);
  });

  it('counts a single shape as a list of one', () => {
    const one = call({ success: Added });
    const more = call({ success: two });
    expect(impacts(one, more).map(({ impact }) => impact)).toEqual([
      'breaking',
    ]);
    expect(impacts(more, one).map(({ impact }) => impact)).toEqual(['quiet']);
  });

  it('is a literal too', () => {
    const fewer = call({ success: Schema.Literals(['light', 'dark']) });
    const more = call({ success: Schema.Literals(['light', 'dark', 'auto']) });
    expect(impacts(fewer, more).map(({ impact }) => impact)).toEqual([
      'breaking',
    ]);
    expect(impacts(more, fewer).map(({ impact }) => impact)).toEqual(['quiet']);
  });

  it('is an error too, the first and the last included', () => {
    const none = call({});
    const one = call({ error: Missing });
    const both = call({ error: Schema.Union([Missing, Locked]) });
    expect(impacts(none, one).map(({ impact }) => impact)).toEqual([
      'breaking',
    ]);
    expect(impacts(one, both).map(({ impact }) => impact)).toEqual([
      'breaking',
    ]);
    expect(impacts(both, one).map(({ impact }) => impact)).toEqual(['quiet']);
    expect(impacts(one, none).map(({ impact }) => impact)).toEqual(['quiet']);
  });

  it('breaks when a check on the whole list changes, in an answer or an error', () => {
    const either = Schema.Union([Missing, Locked]);
    const checked = either.check(
      Schema.makeFilter(() => true, checkAnnotation({ name: 'known' })),
    );
    for (const side of ['success', 'error'] as const) {
      const plain = call({ [side]: either });
      const strict = call({ [side]: checked });
      for (const [before, after] of [
        [plain, strict],
        [strict, plain],
      ] as const)
        expect(impacts(before, after)).toEqual([
          { impact: 'breaking', path: side, reason: 'a check changed' },
        ]);
    }
  });

  it('breaks when the fields inside it change', () => {
    const Renamed = Schema.TaggedStruct('Gone', { key: Schema.String });
    expect(
      impacts(
        call({ success: two }),
        call({ success: Schema.Union([Added, Renamed]) }),
      ).map(({ impact }) => impact),
    ).toEqual(['breaking', 'breaking']);
  });
});
