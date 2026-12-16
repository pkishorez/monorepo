import { Schema, SchemaAST } from 'effect';
import {
  inspectESchema,
  inspectESchemaComposition,
  wireSchema,
} from '../model/index.js';
import {
  CheckRefusal,
  describeChecks,
  isFiniteNumber,
  SnapshotCheckSchema,
  type SnapshotCheck,
} from './check-catalogue.js';

type Checked = {
  readonly checks?: readonly SnapshotCheck[];
  readonly entityReference?: string;
};

export interface SnapshotStructField {
  readonly name: string;
  readonly optional?: true;
  readonly type: SnapshotType;
}

export type SnapshotType =
  | ({ readonly type: 'string' } & Checked)
  | ({ readonly type: 'number' } & Checked)
  | ({ readonly type: 'boolean' } & Checked)
  | ({ readonly type: 'null' } & Checked)
  | ({ readonly type: 'unknown' } & Checked)
  | ({
      readonly type: 'literal';
      readonly value: string | number | boolean;
    } & Checked)
  | ({
      readonly type: 'struct';
      readonly fields: readonly SnapshotStructField[];
    } & Checked)
  | ({ readonly type: 'array'; readonly element: SnapshotType } & Checked)
  | ({ readonly type: 'record'; readonly value: SnapshotType } & Checked)
  | ({
      readonly type: 'union';
      readonly members: readonly SnapshotType[];
      readonly open?: true;
    } & Checked)
  | { readonly type: 'ref'; readonly identity: string }
  | { readonly type: 'recursive'; readonly body: SnapshotType }
  | { readonly type: 'recurse'; readonly depth: number };

const annotations = {
  checks: Schema.optionalKey(Schema.Array(SnapshotCheckSchema)),
  entityReference: Schema.optionalKey(Schema.String),
};

export const SnapshotTypeSchema: Schema.Codec<SnapshotType> = Schema.suspend(
  (): Schema.Codec<SnapshotType> =>
    Schema.Union([
      Schema.Struct({ type: Schema.Literal('string'), ...annotations }),
      Schema.Struct({ type: Schema.Literal('number'), ...annotations }),
      Schema.Struct({ type: Schema.Literal('boolean'), ...annotations }),
      Schema.Struct({ type: Schema.Literal('null'), ...annotations }),
      Schema.Struct({ type: Schema.Literal('unknown'), ...annotations }),
      Schema.Struct({
        type: Schema.Literal('literal'),
        value: Schema.Union([Schema.String, Schema.Finite, Schema.Boolean]),
        ...annotations,
      }),
      Schema.Struct({
        type: Schema.Literal('struct'),
        fields: Schema.Array(
          Schema.Struct({
            name: Schema.String,
            optional: Schema.optionalKey(Schema.Literal(true)),
            type: SnapshotTypeSchema,
          }),
        ),
        ...annotations,
      }),
      Schema.Struct({
        type: Schema.Literal('array'),
        element: SnapshotTypeSchema,
        ...annotations,
      }),
      Schema.Struct({
        type: Schema.Literal('record'),
        value: SnapshotTypeSchema,
        ...annotations,
      }),
      Schema.Struct({
        type: Schema.Literal('union'),
        members: Schema.Array(SnapshotTypeSchema),
        open: Schema.optionalKey(Schema.Literal(true)),
        ...annotations,
      }),
      Schema.Struct({ type: Schema.Literal('ref'), identity: Schema.String }),
      Schema.Struct({
        type: Schema.Literal('recursive'),
        body: SnapshotTypeSchema,
      }),
      Schema.Struct({ type: Schema.Literal('recurse'), depth: Schema.Int }),
    ]) as unknown as Schema.Codec<SnapshotType>,
);

export interface UndescribableField {
  readonly path: string;
  readonly reason: 'type' | 'check';
  readonly detail: string;
}

class Refusal extends Error {
  constructor(readonly field: UndescribableField) {
    super(`${field.path}: ${field.detail}`);
  }
}

const refuse = (path: string, detail: string): never => {
  throw new Refusal({ path: path || '/', reason: 'type', detail });
};

interface Frame {
  readonly target: SchemaAST.AST;
  used: boolean;
}

interface Walk {
  readonly frames: Frame[];
  readonly insideConversion: boolean;
  readonly wire: boolean;
}

/**
 * The annotation that marks a union open, recorded only by `describeWireType`.
 *
 * A reader of an open union skips a member it does not know, so a new member
 * is safe to send.
 */
export const openUnion = { openUnion: true } as const;

const binders = new WeakMap<object, Frame>();
const backReferences = new WeakMap<object, Frame>();

function withChecks<T extends SnapshotType>(
  node: T,
  ast: SchemaAST.AST,
  path: string,
  walk: Walk,
): T {
  if (walk.insideConversion) return node;
  let described: readonly SnapshotCheck[];
  try {
    described = describeChecks(ast.checks);
  } catch (cause) {
    if (!(cause instanceof CheckRefusal)) throw cause;
    throw new Refusal({
      path: path || '/',
      reason: 'check',
      detail: cause.detail,
    });
  }
  if (described.length === 0) return node;
  if (
    node.type === 'ref' ||
    node.type === 'recursive' ||
    node.type === 'recurse'
  ) {
    throw new Refusal({
      path: path || '/',
      reason: 'check',
      detail:
        'a check on a nested ESchema or a recursive schema is not supported',
    });
  }
  return { ...node, checks: described };
}

function entityReferenceOf(ast: SchemaAST.AST): string | undefined {
  const target = (ast.annotations as Record<string, unknown> | undefined)
    ?.entityReference;
  return typeof target === 'string' && target.length > 0 ? target : undefined;
}

function withEntityReference(
  node: SnapshotType,
  ast: SchemaAST.AST,
): SnapshotType {
  const target = entityReferenceOf(ast);
  if (
    target === undefined ||
    node.type === 'ref' ||
    node.type === 'recursive' ||
    node.type === 'recurse' ||
    node.entityReference !== undefined
  ) {
    return node;
  }
  return { ...node, entityReference: target };
}

function union(members: readonly SnapshotType[]): SnapshotType {
  const flat = members.flatMap((member) =>
    member.type === 'union' && member.checks === undefined
      ? member.members
      : [member],
  );
  return flat.length === 1 ? flat[0]! : { type: 'union', members: flat };
}

function encodedEnd(ast: SchemaAST.AST): SchemaAST.AST {
  let current = ast;
  while (current.encoding !== undefined) {
    current = current.encoding[current.encoding.length - 1]!.to;
  }
  return current;
}

function describeStruct(
  ast: SchemaAST.Objects,
  path: string,
  walk: Walk,
): SnapshotType {
  if (ast.indexSignatures.length > 0) {
    const [signature] = ast.indexSignatures;
    if (
      ast.indexSignatures.length > 1 ||
      ast.propertySignatures.length > 0 ||
      !SchemaAST.isString(signature!.parameter) ||
      signature!.parameter.checks !== undefined
    ) {
      refuse(path, 'only a record with plain string keys is supported');
    }
    return withChecks(
      {
        type: 'record',
        value: describe(signature!.type, `${path}/{}`, walk),
      },
      ast,
      path,
      walk,
    );
  }
  const fields = ast.propertySignatures.map((property): SnapshotStructField => {
    if (typeof property.name !== 'string') {
      refuse(path, 'a struct key must be a string');
    }
    const name = property.name as string;
    const fieldPath = `${path}/${name}`;
    const optional =
      SchemaAST.isOptional(property.type) ||
      SchemaAST.isOptional(encodedEnd(property.type));
    const type = describe(property.type, fieldPath, walk);
    return optional ? { name, optional: true, type } : { name, type };
  });
  return withChecks(
    {
      type: 'struct',
      fields: fields.toSorted((a, b) =>
        a.name < b.name ? -1 : a.name > b.name ? 1 : 0,
      ),
    },
    ast,
    path,
    walk,
  );
}

function describeSuspend(
  ast: SchemaAST.Suspend,
  path: string,
  walk: Walk,
): SnapshotType {
  const target = ast.thunk();
  const enclosing = walk.frames.find((frame) => frame.target === target);
  if (enclosing !== undefined) {
    enclosing.used = true;
    const reference: SnapshotType = { type: 'recurse', depth: -1 };
    backReferences.set(reference, enclosing);
    return reference;
  }
  const frame: Frame = { target, used: false };
  walk.frames.push(frame);
  const body = describe(target, path, walk);
  walk.frames.pop();
  if (!frame.used) return body;
  const binder: SnapshotType = { type: 'recursive', body };
  binders.set(binder, frame);
  return binder;
}

function describeDeclaration(
  ast: SchemaAST.Declaration,
  path: string,
  walk: Walk,
): SnapshotType {
  const annotations = ast.annotations as Record<string, unknown> | undefined;
  const toJson = annotations?.toCodecJson ?? annotations?.toCodec;
  if (typeof toJson !== 'function') return { type: 'unknown' };
  const link = (toJson as (parameters: readonly Schema.Top[]) => unknown)(
    ast.typeParameters.map((parameter) =>
      Schema.make(SchemaAST.toEncoded(parameter)),
    ),
  ) as { readonly to: SchemaAST.AST } | undefined;
  return link === undefined
    ? { type: 'unknown' }
    : describe(link.to, path, { ...walk, insideConversion: true });
}

function describe(ast: SchemaAST.AST, path: string, walk: Walk): SnapshotType {
  return withEntityReference(describeNode(ast, path, walk), ast);
}

function describeNode(
  ast: SchemaAST.AST,
  path: string,
  walk: Walk,
): SnapshotType {
  const composition = inspectESchemaComposition(ast);
  if (composition !== undefined) {
    return walk.wire
      ? describe(
          wireSchema(inspectESchema(composition.eschema)).ast,
          path,
          walk,
        )
      : { type: 'ref', identity: composition.identity };
  }
  if (!walk.wire && ast.context?.constructorDefault !== undefined) {
    return refuse(
      path,
      'a constructor default changes what is written without appearing in the stored shape',
    );
  }
  if (ast.encoding !== undefined)
    return describe(encodedEnd(ast), path, { ...walk, insideConversion: true });

  switch (ast._tag) {
    case 'String':
      return withChecks({ type: 'string' }, ast, path, walk);
    case 'Number':
      if (!walk.insideConversion && !isFiniteNumber(ast.checks)) {
        return refuse(
          path,
          'a number may be NaN or Infinity, which JSON cannot store; use Schema.Finite or Schema.Int',
        );
      }
      return withChecks({ type: 'number' }, ast, path, walk);
    case 'Boolean':
      return withChecks({ type: 'boolean' }, ast, path, walk);
    case 'Null':
      return withChecks({ type: 'null' }, ast, path, walk);
    case 'Unknown':
      return withChecks({ type: 'unknown' }, ast, path, walk);
    case 'Literal':
      if (typeof ast.literal === 'bigint') {
        return refuse(path, 'a bigint literal has no JSON form');
      }
      return withChecks(
        { type: 'literal', value: ast.literal },
        ast,
        path,
        walk,
      );
    case 'Enum':
      return withChecks(
        union(ast.enums.map(([, value]) => ({ type: 'literal', value }))),
        ast,
        path,
        walk,
      );
    case 'Union': {
      const described = withChecks(
        union(
          ast.types.map((member, index) =>
            describe(member, `${path}/${index}`, walk),
          ),
        ),
        ast,
        path,
        walk,
      );
      return walk.wire &&
        described.type === 'union' &&
        (ast.annotations as Record<string, unknown> | undefined)?.openUnion ===
          true
        ? { ...described, open: true }
        : described;
    }
    case 'Objects':
      return describeStruct(ast, path, walk);
    case 'Arrays':
      if (ast.elements.length > 0 || ast.rest.length !== 1) {
        return refuse(path, 'a tuple is not supported yet; use an array');
      }
      return withChecks(
        {
          type: 'array',
          element: describe(ast.rest[0]!, `${path}/[]`, walk),
        },
        ast,
        path,
        walk,
      );
    case 'Suspend':
      return describeSuspend(ast, path, walk);
    case 'Declaration':
      if (walk.wire) return describeDeclaration(ast, path, walk);
      return refuse(
        path,
        'a declared type has no JSON form; transform it to a supported shape',
      );
    default:
      return refuse(path, `${ast._tag} has no snapshot type`);
  }
}

function resolveRecursion(
  node: SnapshotType,
  enclosing: readonly Frame[] = [],
): SnapshotType {
  switch (node.type) {
    case 'recursive': {
      const frame = binders.get(node)!;
      return {
        type: 'recursive',
        body: resolveRecursion(node.body, [...enclosing, frame]),
      };
    }
    case 'recurse': {
      const frame = backReferences.get(node);
      if (frame === undefined) return node;
      return {
        type: 'recurse',
        depth: enclosing.length - 1 - enclosing.lastIndexOf(frame),
      };
    }
    case 'struct':
      return {
        ...node,
        fields: node.fields.map((field) => ({
          ...field,
          type: resolveRecursion(field.type, enclosing),
        })),
      };
    case 'array':
      return { ...node, element: resolveRecursion(node.element, enclosing) };
    case 'record':
      return { ...node, value: resolveRecursion(node.value, enclosing) };
    case 'union':
      return {
        ...node,
        members: node.members.map((member) =>
          resolveRecursion(member, enclosing),
        ),
      };
    default:
      return node;
  }
}

export function describeSnapshotType(ast: SchemaAST.AST): SnapshotType {
  return resolveRecursion(
    describe(ast, '', { frames: [], insideConversion: false, wire: false }),
  );
}

/**
 * Describes what a schema's value is on the wire, in JSON, rather than in a
 * table: an ESchema is its latest version with `_v`, a declared type is its
 * JSON form (or `unknown` when it has none), a constructor default is allowed,
 * and a union marked with `openUnion` is recorded as open.
 */
export function describeWireType(ast: SchemaAST.AST): SnapshotType {
  return resolveRecursion(
    describe(ast, '', { frames: [], insideConversion: false, wire: true }),
  );
}

export function findUndescribableField(
  ast: SchemaAST.AST,
): UndescribableField | undefined {
  try {
    describeSnapshotType(ast);
    return undefined;
  } catch (cause) {
    if (cause instanceof Refusal) return cause.field;
    throw cause;
  }
}
