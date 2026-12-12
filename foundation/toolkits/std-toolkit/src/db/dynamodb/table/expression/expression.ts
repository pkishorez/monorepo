import {
  compileConditionExpr,
  exprCondition as makeCondition,
  exprFilter as makeFilter,
  type ConditionOperation,
  type ConditionOps,
} from './condition.js';
import {
  keyConditionExpr as makeKeyCondition,
  type KeyconditionOperation,
  type KeyConditionExprParameters,
  type SortKeyparameter,
} from './key-condition.js';
import { AttributeMapBuilder } from './attribute-map.js';
import type { DynamoAttrResult } from './types.js';
import type { MarshalledOutput } from '../shared/attribute-value/index.js';
import type { IndexDefinition } from './types.js';

type MaybeAttrMaps = {
  ExpressionAttributeNames?: Record<string, string>;
  ExpressionAttributeValues?: MarshalledOutput;
};

export function exprCondition<T>(
  builder: (operations: ConditionOps<T>) => ConditionOperation<T>,
): ConditionOperation<T> {
  return makeCondition(builder);
}

export function exprFilter<T>(
  builder: (operations: ConditionOps<T>) => ConditionOperation<T>,
): ConditionOperation<T> {
  return makeFilter(builder);
}

export function keyConditionExpr(
  index: IndexDefinition,
  parameters: KeyConditionExprParameters,
): KeyconditionOperation {
  return makeKeyCondition(index, parameters);
}

export type {
  ConditionOperation,
  KeyConditionExprParameters,
  SortKeyparameter,
};
export type { IndexDefinition } from './types.js';

export type QueryExprResult = {
  KeyConditionExpression: string;
  FilterExpression?: string;
} & MaybeAttrMaps;

export type ConditionExprResult = {
  ConditionExpression: string;
} & MaybeAttrMaps;

export type FilterExprResult = {
  FilterExpression: string;
} & MaybeAttrMaps;

export type QueryExprInput<T = unknown> = {
  keyCondition: KeyconditionOperation;
  filter?: ConditionOperation<T> | undefined;
  condition?: never;
};

export type ConditionExprInput<T = unknown> = {
  condition: ConditionOperation<T>;
  keyCondition?: never;
  filter?: never;
};

export type FilterExprInput<T = unknown> = {
  filter: ConditionOperation<T>;
  keyCondition?: never;
  condition?: never;
};

export function buildExpr<T>(input: QueryExprInput<T>): QueryExprResult;

export function buildExpr<T>(input: ConditionExprInput<T>): ConditionExprResult;

export function buildExpr<T>(input: FilterExprInput<T>): FilterExprResult;

export function buildExpr<T>(
  input: QueryExprInput<T> | ConditionExprInput<T> | FilterExprInput<T>,
): QueryExprResult | ConditionExprResult | FilterExprResult {
  const { keyCondition, ...options } = input as {
    keyCondition?: KeyconditionOperation;
    filter?: ConditionOperation<T>;
    condition?: ConditionOperation<T>;
  };

  const compiledCondition =
    'condition' in options && options.condition
      ? compileConditionExpr(options.condition)
      : undefined;
  const compiledFilter =
    'filter' in options && options.filter
      ? compileConditionExpr(options.filter)
      : undefined;

  const result: {
    ConditionExpression?: string;
    FilterExpression?: string;
    KeyConditionExpression?: string;
  } & Partial<DynamoAttrResult> = {};

  if (compiledCondition) {
    result.ConditionExpression = compiledCondition.expr.expr;
  }
  if (compiledFilter) {
    result.FilterExpression = compiledFilter.expr.expr;
  }
  if (keyCondition) {
    result.KeyConditionExpression = keyCondition.exprResult.expr;
  }

  const attrs = AttributeMapBuilder.mergeAttrResults(
    [
      compiledCondition?.expr.attrResult,
      compiledFilter?.expr.attrResult,
      keyCondition?.exprResult.attrResult,
    ].filter(Boolean) as DynamoAttrResult[],
  );

  if (Object.keys(attrs.ExpressionAttributeNames).length > 0) {
    result.ExpressionAttributeNames = attrs.ExpressionAttributeNames;
  }
  if (Object.keys(attrs.ExpressionAttributeValues).length > 0) {
    result.ExpressionAttributeValues = attrs.ExpressionAttributeValues;
  }

  return result as QueryExprResult | ConditionExprResult | FilterExprResult;
}
