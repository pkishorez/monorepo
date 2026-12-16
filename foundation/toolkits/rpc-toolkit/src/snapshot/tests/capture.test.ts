import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { describe, expect, it } from 'vitest';
import { ESchema } from '@kestack/std-toolkit/eschema';
import { captureContract, openUnion, parseContract } from '../index.ts';

class Missing extends Schema.TaggedError<Missing>()('Missing', {
  id: Schema.String,
}) {}

const Note = ESchema.make('Note', { text: Schema.String }).build();

const Api = RpcGroup.make(
  Rpc.make('read', {
    payload: { id: Schema.String.check(Schema.isMinLength(1)) },
    success: Note.schema,
    error: Missing,
  }),
  Rpc.make('watch', {
    success: Schema.Union([
      Schema.TaggedStruct('Added', { id: Schema.String }),
      Schema.TaggedStruct('Gone', { id: Schema.String }),
    ]).annotate(openUnion),
    error: Missing,
    stream: true,
  }),
  Rpc.make('ping'),
);

describe('captureContract', () => {
  const captured = captureContract(Api);

  it('sorts the calls, and names each kind', () => {
    expect(Object.keys(captured.rpcs)).toEqual(['ping', 'read', 'watch']);
    expect(captured.rpcs['read']!.kind).toBe('unary');
    expect(captured.rpcs['watch']!.kind).toBe('stream');
  });

  it('writes null where nothing crosses', () => {
    expect(captured.rpcs['ping']).toEqual({
      kind: 'unary',
      payload: null,
      success: null,
      error: null,
    });
  });

  it('keeps checks, and an error as it is sent', () => {
    expect(captured.rpcs['read']!.payload).toEqual({
      type: 'struct',
      fields: [
        {
          name: 'id',
          type: {
            type: 'string',
            checks: [{ check: 'minLength', minLength: 1 }],
          },
        },
      ],
    });
    expect(captured.rpcs['read']!.error).toEqual({
      type: 'struct',
      fields: [
        { name: '_tag', type: { type: 'literal', value: 'Missing' } },
        { name: 'id', type: { type: 'string' } },
      ],
    });
  });

  it('writes an ESchema as its latest version, with _v', () => {
    expect(captured.rpcs['read']!.success).toEqual({
      type: 'struct',
      fields: [
        { name: '_v', type: { type: 'literal', value: 'v1' } },
        { name: 'text', type: { type: 'string' } },
      ],
    });
  });

  it('marks a union open, and takes a stream its items and errors', () => {
    const watch = captured.rpcs['watch']!;
    expect(watch.success).toMatchObject({ type: 'union', open: true });
    expect(watch.error).toEqual(captured.rpcs['read']!.error);
  });

  it('reads back what it wrote', () => {
    expect(parseContract(JSON.parse(JSON.stringify(captured)))).toEqual(
      captured,
    );
  });
});
