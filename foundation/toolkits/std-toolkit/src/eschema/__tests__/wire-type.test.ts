import { Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { ESchema } from '../eschema/index.js';
import {
  describeSnapshotType,
  describeWireType,
  openUnion,
} from '../shared/stored-type/index.js';

describe('describeWireType', () => {
  it('describes a declared type by its JSON form, or as unknown', () => {
    expect(describeWireType(Schema.Uint8Array.ast)).toEqual({ type: 'string' });
    expect(describeWireType(Schema.Json.ast)).toEqual({ type: 'unknown' });
    expect(() => describeSnapshotType(Schema.Json.ast)).toThrow(
      /declared type/,
    );
  });

  it('allows a constructor default, which the wire always carries', () => {
    const Tagged = Schema.TaggedStruct('Done', { at: Schema.Finite });
    expect(describeWireType(Tagged.ast)).toEqual({
      type: 'struct',
      fields: [
        { name: '_tag', type: { type: 'literal', value: 'Done' } },
        { name: 'at', type: { type: 'number', checks: [{ check: 'finite' }] } },
      ],
    });
  });

  it('describes an ESchema as its latest version with _v', () => {
    const Note = ESchema.make('Note', { text: Schema.String })
      .evolve('v2', { pinned: Schema.Boolean }, (v1) => ({
        ...v1,
        pinned: false,
      }))
      .build();
    expect(describeWireType(Note.schema.ast)).toEqual({
      type: 'struct',
      fields: [
        { name: '_v', type: { type: 'literal', value: 'v2' } },
        { name: 'pinned', type: { type: 'boolean' } },
        { name: 'text', type: { type: 'string' } },
      ],
    });
    expect(describeSnapshotType(Note.schema.ast)).toEqual({
      type: 'ref',
      identity: 'Note',
    });
  });

  it('records a union marked open, which a table snapshot ignores', () => {
    const Kind = Schema.Literals(['a', 'b']).annotate(openUnion);
    expect(describeWireType(Kind.ast)).toMatchObject({
      type: 'union',
      open: true,
    });
    expect(describeSnapshotType(Kind.ast)).not.toHaveProperty('open');
  });
});
