import { Schema, SchemaAST } from 'effect';
import type { Check } from './definition/index.ts';

type SurelyFits = (value: unknown, before?: unknown) => boolean;

export const checkerOf =
  (name: string) =>
  (schema: Schema.Top | undefined): Check => {
    if (!schema) return () => {};
    const type = Schema.toType(schema);
    let fits: SurelyFits | undefined;
    let decode: ((value: unknown) => unknown) | undefined;
    return (value, what, before) => {
      if ((fits ??= fitsOf(type.ast))(value, before)) return;
      decode ??= Schema.decodeUnknownSync(type);
      try {
        decode(value);
      } catch (error) {
        throw new TypeError(
          `[@kestack/kabuki] ${name}: ${typeof what === 'string' ? what : what()} does not match its Schema\n${(error as Error).message}`,
        );
      }
    };
  };

const fitsOf = (ast: SchemaAST.AST): SurelyFits => {
  if (!ast.checks) {
    if (SchemaAST.isString(ast)) return (value) => typeof value === 'string';
    if (SchemaAST.isNumber(ast)) return (value) => typeof value === 'number';
    if (SchemaAST.isBoolean(ast)) return (value) => typeof value === 'boolean';
    if (SchemaAST.isNull(ast)) return (value) => value === null;
    if (SchemaAST.isUndefined(ast)) return (value) => value === undefined;
    if (SchemaAST.isLiteral(ast)) return (value) => value === ast.literal;
    if (SchemaAST.isObjects(ast) && isPlainStruct(ast)) return structFits(ast);
    if (SchemaAST.isArrays(ast) && isPlainList(ast))
      return listFits(ast.rest[0]!);
    if (SchemaAST.isUnion(ast) && ast.options?.mode !== 'oneOf')
      return anyFits(ast);
  }
  const matches = Schema.is(Schema.make(ast));
  return (value) => matches(value);
};

const isPlainStruct = (ast: SchemaAST.Objects) =>
  ast.indexSignatures.length === 0 &&
  ast.propertySignatures.length > 0 &&
  ast.propertySignatures.every(({ name }) => !(name in Object.prototype));

const isPlainList = (ast: SchemaAST.Arrays) =>
  ast.elements.length === 0 && ast.rest.length === 1;

const structFits = (ast: SchemaAST.Objects): SurelyFits => {
  const fields = ast.propertySignatures.map(({ name, type }) => ({
    name,
    optional: SchemaAST.isOptional(type),
    fits: fitsOf(type),
  }));
  return (value, before) => {
    if (!isObject(value)) return false;
    const was = isObject(before) ? before : undefined;
    for (const { name, optional, fits } of fields) {
      if (!(name in value)) {
        if (optional) continue;
        return false;
      }
      const next = value[name];
      if (was && name in was && Object.is(next, was[name])) continue;
      if (!fits(next, was?.[name])) return false;
    }
    return true;
  };
};

const listFits = (item: SchemaAST.AST): SurelyFits => {
  const fits = fitsOf(item);
  return (value, before) => {
    if (!Array.isArray(value)) return false;
    const was: ReadonlyArray<unknown> = Array.isArray(before) ? before : [];
    const fromEnd = was.length - value.length;
    for (let index = 0; index < value.length; index++) {
      const one = value[index];
      if (index < was.length && Object.is(one, was[index])) continue;
      const last = index + fromEnd;
      if (last >= 0 && last < was.length && Object.is(one, was[last])) continue;
      if (!fits(one, was[index])) return false;
    }
    return true;
  };
};

const anyFits = (ast: SchemaAST.Union): SurelyFits => {
  const members = ast.types.map(fitsOf);
  const beforeMatchedSameMember =
    ast.types.filter((type) => !isNothing(type)).length === 1;
  return (value, before) => {
    for (const fits of members)
      if (fits(value, beforeMatchedSameMember ? before : undefined))
        return true;
    return false;
  };
};

const isNothing = (ast: SchemaAST.AST) =>
  SchemaAST.isNull(ast) || SchemaAST.isUndefined(ast);

const isObject = (
  value: unknown,
): value is Readonly<Record<PropertyKey, unknown>> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
