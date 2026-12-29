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

const changes = (
  before: RpcGroup.RpcGroup<any>,
  after: RpcGroup.RpcGroup<any>,
) =>
  diffContract(captureContract(before), captureContract(after)).map(
    ({ impact, path, reason }) =>
      `${impact}: ${[path.join('.'), reason].filter(Boolean).join(': ')}`,
  );

interface Case {
  readonly title: string;
  readonly before: RpcGroup.RpcGroup<any>;
  readonly after: RpcGroup.RpcGroup<any>;
  readonly there: ReadonlyArray<string>;
  readonly back?: ReadonlyArray<string>;
}

const expectChanges = (cases: ReadonlyArray<Case>) => {
  for (const { title, before, after, there, back } of cases) {
    expect(changes(before, after), title).toEqual(there);
    if (back !== undefined)
      expect(changes(after, before), `${title}, and back`).toEqual(back);
  }
};

const base = call({ payload: { id: Schema.String }, success: Schema.String });
const same = <F extends Schema.Struct.Fields>(fields: F) =>
  Schema.Struct({ _tag: Schema.Literal('Same'), ...fields });
const two = Schema.Union([Added, Gone]);
const three = Schema.Union([Added, Gone, Moved]);
const either = Schema.Union([Missing, Locked]);
const checked = either.check(
  Schema.makeFilter(() => true, checkAnnotation({ name: 'known' })),
);

describe('diffContract', () => {
  it('tells what changed about a call', () => {
    expectChanges([
      {
        title: 'a new call',
        before: base,
        after: base.add(Rpc.make('other')),
        there: ['quiet: a new call'],
        back: ['breaking: the call was removed'],
      },
      {
        title: 'a renamed call',
        before: RpcGroup.make(Rpc.make('old')),
        after: RpcGroup.make(Rpc.make('new')),
        there: ['quiet: a new call', 'breaking: the call was removed'],
      },
      {
        title: 'unary to stream',
        before: base,
        after: call({
          payload: { id: Schema.String },
          success: Schema.String,
          stream: true,
        }),
        there: ['breaking: it changed from unary to stream'],
        back: ['breaking: it changed from stream to unary'],
      },
    ]);
  });

  it('is quiet about a new optional field, on either side', () => {
    const note = Schema.optionalKey(Schema.String);
    expectChanges([
      {
        title: 'in a payload',
        before: base,
        after: call({
          payload: { id: Schema.String, note },
          success: Schema.String,
        }),
        there: ['quiet: payload.note: a new optional field'],
      },
      {
        title: 'in a success',
        before: call({ success: Schema.Struct({ id: Schema.String }) }),
        after: call({ success: Schema.Struct({ id: Schema.String, note }) }),
        there: ['quiet: success.note: a new optional field'],
      },
    ]);
  });

  it('breaks when a field or its type changes', () => {
    expectChanges([
      {
        title: 'the payload is removed',
        before: base,
        after: call({ success: Schema.String }),
        there: ['breaking: payload: it no longer carries a value'],
      },
      {
        title: 'a field is removed',
        before: call({ payload: { id: Schema.String, note: Schema.String } }),
        after: call({ payload: { id: Schema.String } }),
        there: ['breaking: payload.note: a field was removed'],
      },
      {
        title: 'a field is renamed',
        before: base,
        after: call({
          payload: { key: Schema.String },
          success: Schema.String,
        }),
        there: [
          'breaking: payload.id: a field was removed',
          'breaking: payload.key: a new required field',
        ],
      },
      {
        title: 'a new required field',
        before: base,
        after: call({
          payload: { id: Schema.String, note: Schema.String },
          success: Schema.String,
        }),
        there: ['breaking: payload.note: a new required field'],
      },
      {
        title: 'an optional field made required',
        before: call({ payload: { id: Schema.optionalKey(Schema.String) } }),
        after: call({ payload: { id: Schema.String } }),
        there: ['breaking: payload.id: an optional field became required'],
      },
      {
        title: 'a changed type',
        before: base,
        after: call({ payload: { id: Schema.Finite }, success: Schema.String }),
        there: ['breaking: payload.id: the type changed from string to number'],
      },
    ]);
  });

  it('breaks when a check is added or removed, on a field or a whole list of choices', () => {
    expectChanges([
      {
        title: 'on a field',
        before: base,
        after: call({
          payload: { id: Schema.String.check(Schema.isMaxLength(9)) },
          success: Schema.String,
        }),
        there: ['breaking: payload.id: a check changed'],
        back: ['breaking: payload.id: a check changed'],
      },
      {
        title: 'on a list of answers',
        before: call({ success: either }),
        after: call({ success: checked }),
        there: ['breaking: success: a check changed'],
        back: ['breaking: success: a check changed'],
      },
      {
        title: 'on a list of errors',
        before: call({ error: either }),
        after: call({ error: checked }),
        there: ['breaking: error: a check changed'],
        back: ['breaking: error: a check changed'],
      },
    ]);
  });

  it('breaks when an answer gains a choice, and not when it loses one', () => {
    expectChanges([
      {
        title: 'a tagged choice',
        before: call({ success: two }),
        after: call({ success: three }),
        there: ['breaking: success.Moved: a new choice'],
        back: ['quiet: success.Moved: a choice was removed'],
      },
      {
        title: 'a plain value, named by its value',
        before: call({ success: Schema.Literals(['on', 'off']) }),
        after: call({ success: Schema.Literals(['on', 'off', 'away']) }),
        there: ['breaking: success."away": a new choice'],
        back: ['quiet: success."away": a choice was removed'],
      },
      {
        title: 'a single shape, counted as a list of one',
        before: call({ success: Added }),
        after: call({ success: two }),
        there: ['breaking: success.Gone: a new choice'],
        back: ['quiet: success.Gone: a choice was removed'],
      },
      {
        title: 'the first error',
        before: call({}),
        after: call({ error: Missing }),
        there: ['breaking: error.Missing: a new choice'],
        back: ['quiet: error.Missing: a choice was removed'],
      },
      {
        title: 'another error',
        before: call({ error: Missing }),
        after: call({ error: either }),
        there: ['breaking: error.Locked: a new choice'],
        back: ['quiet: error.Locked: a choice was removed'],
      },
    ]);
  });

  it('is the other way round in what a client sends', () => {
    expectChanges([
      {
        title: 'a tagged choice',
        before: call({ payload: { event: two } }),
        after: call({ payload: { event: three } }),
        there: ['quiet: payload.event.Moved: a new choice'],
        back: ['breaking: payload.event.Moved: a choice was removed'],
      },
    ]);
  });

  it('compares choices by what is in them, not by their order', () => {
    expectChanges([
      {
        title: 'another order',
        before: call({ success: two }),
        after: call({ success: Schema.Union([Gone, Added]) }),
        there: [],
      },
      {
        title: 'a renamed field inside a choice',
        before: call({ success: two }),
        after: call({
          success: Schema.Union([
            Added,
            Schema.TaggedStruct('Gone', { key: Schema.String }),
          ]),
        }),
        there: [
          'breaking: success.Gone.id: a field was removed',
          'breaking: success.Gone.key: a new required field',
        ],
      },
    ]);
  });

  it('breaks when one of two choices with the same tag changes inside', () => {
    const second = same({ two: Schema.String });
    expect(
      diffContract(
        captureContract(
          call({
            success: Schema.Union([same({ one: Schema.String }), second]),
          }),
        ),
        captureContract(
          call({
            success: Schema.Union([same({ one: Schema.Finite }), second]),
          }),
        ),
      ).map(({ impact, reason }) => `${impact}: ${reason}`),
    ).toContain('breaking: a new choice');
  });
});
