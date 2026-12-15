import { Schema, SchemaAST } from 'effect';
import type { Check } from './definition/index.ts';

type Whole = (value: unknown) => boolean;
type Fits = (value: unknown, before: unknown) => boolean;

export const checkerOf =
  (name: string) =>
  (schema: Schema.Top | undefined): Check => {
    if (!schema) return () => {};
    const type = Schema.toType(schema);
    const decode = Schema.decodeUnknownSync(type);
    let fits: Fits | undefined;
    return (value, what, before) => {
      if (before !== undefined && (fits ??= fitsOf(type.ast))(value, before))
        return;
      try {
        decode(value);
      } catch (error) {
        throw new TypeError(
          `[@kestack/kabuki] ${name}: ${what} does not match its Schema\n${(error as Error).message}`,
        );
      }
    };
  };

const fitsOf = (ast: SchemaAST.AST): Fits => {
  const matches = Schema.is(Schema.make(ast));
  const whole = (value: unknown) => matches(value);
  if (ast.checks) return whole;
  if (SchemaAST.isObjects(ast) && ast.indexSignatures.length === 0)
    return structFits(ast, whole);
  if (
    SchemaAST.isArrays(ast) &&
    ast.elements.length === 0 &&
    ast.rest.length === 1
  )
    return listFits(ast.rest[0]!, whole);
  if (SchemaAST.isUnion(ast)) {
    const [only, ...more] = ast.types.filter((type) => !isNothing(type));
    if (only && more.length === 0) {
      const fits = fitsOf(only);
      return (value, before) =>
        value == null || before == null ? whole(value) : fits(value, before);
    }
  }
  return whole;
};

const structFits = (ast: SchemaAST.Objects, whole: Whole): Fits => {
  const fields = ast.propertySignatures.map(
    ({ name, type }) => [name, fitsOf(type)] as const,
  );
  return (value, before) => {
    if (!isObject(value) || !isObject(before)) return whole(value);
    return fields.every(([field, fits]) => {
      if (!(field in value)) return !(field in before);
      return (
        (field in before && Object.is(value[field], before[field])) ||
        fits(value[field], before[field])
      );
    });
  };
};

const listFits = (item: SchemaAST.AST, whole: Whole): Fits => {
  const fits = fitsOf(item);
  return (value, before) => {
    if (!Array.isArray(value) || !Array.isArray(before)) return whole(value);
    const had = (one: unknown, index: number) =>
      index >= 0 && index < before.length && Object.is(one, before[index]);
    const fromEnd = before.length - value.length;
    return value.every(
      (one, index) =>
        had(one, index) ||
        had(one, index + fromEnd) ||
        fits(one, before[index]),
    );
  };
};

const isNothing = (ast: SchemaAST.AST) =>
  SchemaAST.isNull(ast) || SchemaAST.isUndefined(ast);

const isObject = (
  value: unknown,
): value is Readonly<Record<PropertyKey, unknown>> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
