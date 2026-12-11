import { Schema } from 'effect';
import type { Tagged } from './definition/index.ts';

export type Codec<T> = Schema.Codec<T, unknown, never, never>;

export type Fields = Schema.Struct.Fields;

export type Case = Fields | Schema.Struct<Fields>;

export type Cases = { readonly [tag: string]: Case };

type FieldsOf<C> = C extends Schema.Struct<infer F> ? F : C;

export type StructWritten = Codec<any> | Fields;

export type TaggedWritten = Codec<any> | Cases;

export type StructOf<W> = W extends Schema.Top
  ? W['Type']
  : W extends Fields
    ? Schema.Struct<W>['Type']
    : never;

export type TaggedOf<W> = (
  W extends Schema.Top
    ? W['Type']
    : W extends Cases
      ? {
          [K in keyof W & string]: Schema.TaggedStruct<
            K,
            FieldsOf<W[K]>
          >['Type'];
        }[keyof W & string]
      : never
) extends infer T extends Tagged
  ? T
  : never;

export const structOf = (
  written: StructWritten | undefined,
): Codec<unknown> | undefined =>
  written === undefined || Schema.isSchema(written)
    ? (written as Codec<unknown> | undefined)
    : (Schema.Struct(written) as unknown as Codec<unknown>);

export const taggedOf = (
  written: TaggedWritten | undefined,
): Codec<Tagged> | undefined =>
  written === undefined || Schema.isSchema(written)
    ? (written as Codec<Tagged> | undefined)
    : (Schema.Union(
        Object.entries(written).map(([tag, written]) => caseOf(tag, written)),
      ).pipe(Schema.toTaggedUnion('_tag')) as unknown as Codec<Tagged>);

const caseOf = (tag: string, written: Case): Codec<Tagged> => {
  if (!Schema.isSchema(written))
    return Schema.TaggedStruct(tag, written) as unknown as Codec<Tagged>;
  if (!('fields' in written))
    throw new Error(
      `[@kestack/kabuki] the case ${JSON.stringify(tag)} is written as its fields or a \`Schema.Struct\` of them`,
    );
  const tagged = written.mapFields(
    (fields) => ({ _tag: Schema.tag(tag), ...fields }),
    { unsafePreserveChecks: true },
  );
  const { annotations } = written.ast;
  return (annotations
    ? tagged.annotate(annotations)
    : tagged) as unknown as Codec<Tagged>;
};
