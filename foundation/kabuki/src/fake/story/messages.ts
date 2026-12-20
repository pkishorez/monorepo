import { SchemaAST } from 'effect';
import type { AnyActor, Tagged } from '../../core/index.ts';

const valuesOf = (ast: SchemaAST.AST): ReadonlyArray<unknown> | undefined => {
  if (SchemaAST.isLiteral(ast)) return [ast.literal];
  if (SchemaAST.isBoolean(ast)) return [false, true];
  if (SchemaAST.isNull(ast)) return [null];
  if (SchemaAST.isUndefined(ast)) return [undefined];
  if (SchemaAST.isUnion(ast)) {
    const each = ast.types.map(valuesOf);
    if (each.every((values) => values !== undefined)) return each.flat();
  }
  const examples = ast.annotations?.examples;
  return Array.isArray(examples) ? examples : undefined;
};

const casesOf = (ast: SchemaAST.AST): ReadonlyArray<SchemaAST.AST> =>
  SchemaAST.isUnion(ast) ? ast.types.flatMap(casesOf) : [ast];

const fieldsOf = (
  ast: SchemaAST.AST,
): ReadonlyArray<SchemaAST.PropertySignature> =>
  SchemaAST.isObjects(ast) ? ast.propertySignatures : [];

export const everyMessage = (actor: AnyActor): ReadonlyArray<Tagged> => {
  const schema = actor.definition.schemas.message;
  if (!schema) return [];
  return casesOf(schema.ast).flatMap((member) => {
    const fields = fieldsOf(member);
    const tagged = fields.find(({ name }) => name === '_tag')?.type;
    const tag =
      tagged && SchemaAST.isLiteral(tagged) ? String(tagged.literal) : '';
    return fields.reduce<ReadonlyArray<Record<string, unknown>>>(
      (messages, { name, type }) => {
        const values = valuesOf(type);
        if (values === undefined)
          throw new Error(
            `Story.explore: the Message ${tag} has no values for its field ${String(name)}: give examples on its Schema, or list messages`,
          );
        const optional = SchemaAST.isOptional(type);
        return messages.flatMap((message) =>
          values.map((value) =>
            optional && value === undefined
              ? message
              : { ...message, [name]: value },
          ),
        );
      },
      [{}],
    ) as ReadonlyArray<Tagged>;
  });
};
