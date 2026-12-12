import type { ExprResult, ValidPaths } from './types.js';
import type { Get, Paths } from 'type-fest';
import { AttributeMapBuilder } from './attribute-map.js';

export type CompiledConditionOperation<T = unknown> = {
  type: 'condition_operation';
  expr: ExprResult;
  value?: T;
};

export type FieldRef<T = unknown> = {
  readonly type: 'field_ref';
  readonly key: ValidPaths<T>;
};

export type CondOperation<T = unknown> = {
  type: 'condition_condition';
  key: ValidPaths<T>;
  op: '=' | '<>' | '<' | '<=' | '>' | '>=';
  value: unknown | FieldRef<T>;
};

export type AndOperation<T = unknown> = {
  type: 'condition_and';
  conditions: AnyCondition<T>[];
};

export type OrOperation<T = unknown> = {
  type: 'condition_or';
  conditions: AnyCondition<T>[];
};

export type AttributeNotExistsOperation<T = unknown> = {
  type: 'condition_attribute_not_exists';
  key: ValidPaths<T>;
};

export type AttributeExistsOperation<T = unknown> = {
  type: 'condition_attribute_exists';
  key: ValidPaths<T>;
};

type AnyCondition<T = unknown> =
  | CondOperation<T>
  | AndOperation<T>
  | OrOperation<T>
  | AttributeNotExistsOperation<T>
  | AttributeExistsOperation<T>;

export type ConditionOperation<T = unknown> = AnyCondition<T>;

type ValidConditionKeys<T> = T extends unknown
  ? unknown extends T
    ? string
    : Paths<T, { bracketNotation: true }>
  : never;

export type ConditionOps<T> = {
  ref: <Key extends ValidConditionKeys<T>>(key: Key) => FieldRef<T>;

  cond: <Key extends ValidConditionKeys<T>>(
    key: Key,
    op: '=' | '<>' | '<' | '<=' | '>' | '>=',
    value: Get<T, Key> | FieldRef<T>,
  ) => CondOperation<T>;

  and: (...ops: AnyCondition<T>[]) => AndOperation<T>;

  or: (...ops: AnyCondition<T>[]) => OrOperation<T>;

  attributeNotExists: <Key extends ValidConditionKeys<T>>(
    key: Key,
  ) => AttributeNotExistsOperation<T>;

  attributeExists: <Key extends ValidConditionKeys<T>>(
    key: Key,
  ) => AttributeExistsOperation<T>;
};

function ref<T, Key extends ValidPaths<T> = ValidPaths<T>>(
  key: Key,
): FieldRef<T> {
  return { type: 'field_ref', key };
}

function and<T>(...ops: AnyCondition<T>[]): AndOperation<T> {
  return { type: 'condition_and', conditions: ops };
}

function or<T>(...ops: AnyCondition<T>[]): OrOperation<T> {
  return { type: 'condition_or', conditions: ops };
}

function attributeNotExists<T, Key extends ValidPaths<T> = ValidPaths<T>>(
  key: Key,
): AttributeNotExistsOperation<T> {
  return { type: 'condition_attribute_not_exists', key };
}

function attributeExists<T, Key extends ValidPaths<T> = ValidPaths<T>>(
  key: Key,
): AttributeExistsOperation<T> {
  return { type: 'condition_attribute_exists', key };
}

export function exprCondition<T>(
  builder: (ops: ConditionOps<T>) => AnyCondition<T>,
): ConditionOperation<T> {
  return builder({
    ref: (key) => ref<T>(key as ValidPaths<T>),
    cond: (key, op, value) => ({
      type: 'condition_condition',
      key: key as ValidPaths<T>,
      op,
      value,
    }),
    and: (...ops: AnyCondition<T>[]) => and<T>(...ops),
    or: (...ops: AnyCondition<T>[]) => or<T>(...ops),
    attributeNotExists: (key) => attributeNotExists<T>(key as ValidPaths<T>),
    attributeExists: (key) => attributeExists<T>(key as ValidPaths<T>),
  });
}

export function exprFilter<T>(
  builder: (ops: ConditionOps<T>) => AnyCondition<T>,
): ConditionOperation<T> {
  return exprCondition(builder);
}

export function compileConditionExpr<T>(
  operation: ConditionOperation<T>,
): CompiledConditionOperation<T> {
  const attrBuilder = new AttributeMapBuilder('cf_');

  function compile(op: AnyCondition<T>): string {
    switch (op.type) {
      case 'condition_condition': {
        const left = attrBuilder.attr(op.key);
        const candidate = op.value;
        const right =
          typeof candidate === 'object' &&
          candidate !== null &&
          'type' in candidate &&
          candidate.type === 'field_ref' &&
          'key' in candidate &&
          typeof candidate.key === 'string'
            ? attrBuilder.attr(candidate.key)
            : attrBuilder.value(candidate);
        return `${left} ${op.op} ${right}`;
      }
      case 'condition_and': {
        const exprs = op.conditions.map(compile);
        return `${exprs.join(' AND ')}`;
      }
      case 'condition_or': {
        const exprs = op.conditions.map(compile);
        return `${exprs.join(' OR ')}`;
      }
      case 'condition_attribute_not_exists':
        return `attribute_not_exists(${attrBuilder.attr(op.key)})`;
      case 'condition_attribute_exists':
        return `attribute_exists(${attrBuilder.attr(op.key)})`;
    }
  }

  return {
    type: 'condition_operation',
    expr: {
      expr: compile(operation),
      attrResult: attrBuilder.build(),
    },
  };
}
