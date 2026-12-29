import { describe, expect, it } from 'vitest';
import { AttributeMapBuilder } from '../attribute-map.js';
import {
  compileConditionExpr,
  exprCondition,
  type ConditionOperation,
} from '../condition.js';
import { buildExpr, exprFilter } from '../expression.js';
import {
  keyConditionExpr,
  type KeyConditionExprParameters,
} from '../key-condition.js';
import type { IndexDefinition } from '../types.js';

type TestEntity = {
  age: number;
  status: string;
  name: string;
  score: number;
  user: { name: string; address: { city: string } };
};

const index: IndexDefinition = { pk: 'PK', sk: 'SK' };
const pkOnlyIndex = { pk: 'PK' } as IndexDefinition;

describe('AttributeMapBuilder', () => {
  it.each([
    { path: 'age', expr: '#cf_attr_1', names: { '#cf_attr_1': 'age' } },
    {
      path: 'user.name',
      expr: '#cf_attr_1.#cf_attr_2',
      names: { '#cf_attr_1': 'user', '#cf_attr_2': 'name' },
    },
    {
      path: 'items[0]',
      expr: '#cf_attr_1[0]',
      names: { '#cf_attr_1': 'items' },
    },
    {
      path: 'items[0].name',
      expr: '#cf_attr_1[0].#cf_attr_2',
      names: { '#cf_attr_1': 'items', '#cf_attr_2': 'name' },
    },
  ])('names every part of the path $path', ({ path, expr, names }) => {
    const builder = new AttributeMapBuilder('cf_');
    expect(builder.attr(path)).toBe(expr);
    expect(builder.build().ExpressionAttributeNames).toEqual(names);
  });

  it.each([
    { value: 'hello', stored: { S: 'hello' } },
    { value: 42, stored: { N: '42' } },
    { value: true, stored: { BOOL: true } },
  ])('marshalls the value $value', ({ value, stored }) => {
    const builder = new AttributeMapBuilder('u_');
    expect(builder.value(value)).toBe(':u_value_1');
    expect(builder.build().ExpressionAttributeValues).toEqual({
      ':u_value_1': stored,
    });
  });

  it.each(['u_', 'cf_', 'k_'] as const)(
    'counts names and values together under the prefix %s',
    (prefix) => {
      const builder = new AttributeMapBuilder(prefix);
      expect(builder.build()).toEqual({
        ExpressionAttributeNames: {},
        ExpressionAttributeValues: {},
      });
      expect(builder.attr('pk')).toBe(`#${prefix}attr_1`);
      expect(builder.value('USER#123')).toBe(`:${prefix}value_2`);
      expect(builder.attr('sk')).toBe(`#${prefix}attr_3`);
      expect(builder.build()).toEqual({
        ExpressionAttributeNames: {
          [`#${prefix}attr_1`]: 'pk',
          [`#${prefix}attr_3`]: 'sk',
        },
        ExpressionAttributeValues: {
          [`:${prefix}value_2`]: { S: 'USER#123' },
        },
      });
    },
  );

  it('merges several results, and none', () => {
    expect(
      AttributeMapBuilder.mergeAttrResults([
        {
          ExpressionAttributeNames: { '#a': 'foo' },
          ExpressionAttributeValues: { ':a': { S: 'bar' } },
        },
        {
          ExpressionAttributeNames: { '#b': 'baz' },
          ExpressionAttributeValues: { ':b': { N: '1' } },
        },
      ]),
    ).toEqual({
      ExpressionAttributeNames: { '#a': 'foo', '#b': 'baz' },
      ExpressionAttributeValues: { ':a': { S: 'bar' }, ':b': { N: '1' } },
    });
    expect(AttributeMapBuilder.mergeAttrResults([])).toEqual({
      ExpressionAttributeNames: {},
      ExpressionAttributeValues: {},
    });
  });
});

interface ConditionCase {
  readonly title: string;
  readonly condition: ConditionOperation<TestEntity>;
  readonly operation: ConditionOperation<TestEntity>;
  readonly expr: string;
  readonly names: Record<string, string>;
  readonly values: Record<string, unknown>;
}

const comparison = (
  key: 'age' | 'status' | 'score',
  op: '=' | '<>' | '<' | '<=' | '>' | '>=',
  value: string | number,
): ConditionCase => ({
  title: `${key} ${op} ${value}`,
  condition: exprCondition<TestEntity>(($) => $.cond(key, op, value as never)),
  operation: { type: 'condition_condition', key, op, value },
  expr: `#cf_attr_1 ${op} :cf_value_2`,
  names: { '#cf_attr_1': key },
  values: {
    ':cf_value_2':
      typeof value === 'string' ? { S: value } : { N: String(value) },
  },
});

const over18 = {
  type: 'condition_condition',
  key: 'age',
  op: '>',
  value: 18,
} as const;
const active = {
  type: 'condition_condition',
  key: 'status',
  op: '=',
  value: 'active',
} as const;
const pending = { ...active, value: 'pending' } as const;

const conditions: readonly ConditionCase[] = [
  comparison('status', '=', 'active'),
  comparison('status', '<>', 'deleted'),
  comparison('age', '<', 18),
  comparison('age', '<=', 65),
  comparison('age', '>', 18),
  comparison('score', '>=', 90),
  {
    title: 'and',
    condition: exprCondition<TestEntity>(($) =>
      $.and($.cond('age', '>', 18), $.cond('status', '=', 'active')),
    ),
    operation: { type: 'condition_and', conditions: [over18, active] },
    expr: '#cf_attr_1 > :cf_value_2 AND #cf_attr_3 = :cf_value_4',
    names: { '#cf_attr_1': 'age', '#cf_attr_3': 'status' },
    values: { ':cf_value_2': { N: '18' }, ':cf_value_4': { S: 'active' } },
  },
  {
    title: 'or',
    condition: exprCondition<TestEntity>(($) =>
      $.or($.cond('status', '=', 'active'), $.cond('status', '=', 'pending')),
    ),
    operation: { type: 'condition_or', conditions: [active, pending] },
    expr: '#cf_attr_1 = :cf_value_2 OR #cf_attr_3 = :cf_value_4',
    names: { '#cf_attr_1': 'status', '#cf_attr_3': 'status' },
    values: {
      ':cf_value_2': { S: 'active' },
      ':cf_value_4': { S: 'pending' },
    },
  },
  {
    title: 'attributeNotExists',
    condition: exprCondition<TestEntity>(($) => $.attributeNotExists('name')),
    operation: { type: 'condition_attribute_not_exists', key: 'name' },
    expr: 'attribute_not_exists(#cf_attr_1)',
    names: { '#cf_attr_1': 'name' },
    values: {},
  },
  {
    title: 'attributeExists',
    condition: exprCondition<TestEntity>(($) => $.attributeExists('name')),
    operation: { type: 'condition_attribute_exists', key: 'name' },
    expr: 'attribute_exists(#cf_attr_1)',
    names: { '#cf_attr_1': 'name' },
    values: {},
  },
  {
    title: 'a reference to another field',
    condition: exprCondition<TestEntity>(($) =>
      $.cond('age', '<', $.ref('score')),
    ),
    operation: {
      type: 'condition_condition',
      key: 'age',
      op: '<',
      value: { type: 'field_ref', key: 'score' },
    },
    expr: '#cf_attr_1 < #cf_attr_2',
    names: { '#cf_attr_1': 'age', '#cf_attr_2': 'score' },
    values: {},
  },
  {
    title: 'a nested path',
    condition: exprCondition<TestEntity>(($) =>
      $.cond('user.name', '=', 'John'),
    ),
    operation: {
      type: 'condition_condition',
      key: 'user.name',
      op: '=',
      value: 'John',
    },
    expr: '#cf_attr_1.#cf_attr_2 = :cf_value_3',
    names: { '#cf_attr_1': 'user', '#cf_attr_2': 'name' },
    values: { ':cf_value_3': { S: 'John' } },
  },
];

describe('a condition', () => {
  it('builds and compiles each operation', () => {
    for (const row of conditions) {
      expect(row.condition, row.title).toEqual(row.operation);
      expect(compileConditionExpr(row.condition), row.title).toEqual({
        type: 'condition_operation',
        expr: {
          expr: row.expr,
          attrResult: {
            ExpressionAttributeNames: row.names,
            ExpressionAttributeValues: row.values,
          },
        },
      });
    }
  });

  it('nests an or inside an and', () => {
    expect(
      exprCondition<TestEntity>(($) =>
        $.and(
          $.or(
            $.cond('status', '=', 'active'),
            $.cond('status', '=', 'pending'),
          ),
          $.cond('age', '>', 18),
        ),
      ),
    ).toEqual({
      type: 'condition_and',
      conditions: [
        { type: 'condition_or', conditions: [active, pending] },
        over18,
      ],
    });
  });

  it('is built the same way as a filter', () => {
    expect(exprFilter<TestEntity>(($) => $.cond('age', '>', 18))).toEqual(
      exprCondition<TestEntity>(($) => $.cond('age', '>', 18)),
    );
  });
});

const pkExpr = '#k_attr_1 = :k_value_2';
const pk = { ':k_value_2': { S: 'USER#123' } };

const sortKeys: readonly {
  readonly title: string;
  readonly sk: KeyConditionExprParameters['sk'];
  readonly expr: string;
  readonly values: Record<string, unknown>;
}[] = [
  {
    title: 'equality',
    sk: 'PROFILE',
    expr: '#k_attr_3 = :k_value_4',
    values: { ':k_value_4': { S: 'PROFILE' } },
  },
  {
    title: 'beginsWith',
    sk: { beginsWith: 'ORDER#' },
    expr: 'begins_with(#k_attr_3, :k_value_4)',
    values: { ':k_value_4': { S: 'ORDER#' } },
  },
  {
    title: 'between',
    sk: { between: ['2024-01', '2024-12'] },
    expr: '#k_attr_3 BETWEEN :k_value_4 AND :k_value_5',
    values: { ':k_value_4': { S: '2024-01' }, ':k_value_5': { S: '2024-12' } },
  },
  {
    title: '<',
    sk: { '<': 'Z' },
    expr: '#k_attr_3 < :k_value_4',
    values: { ':k_value_4': { S: 'Z' } },
  },
  {
    title: '<=',
    sk: { '<=': 'Z' },
    expr: '#k_attr_3 <= :k_value_4',
    values: { ':k_value_4': { S: 'Z' } },
  },
  {
    title: '>',
    sk: { '>': 'A' },
    expr: '#k_attr_3 > :k_value_4',
    values: { ':k_value_4': { S: 'A' } },
  },
  {
    title: '>=',
    sk: { '>=': 'A' },
    expr: '#k_attr_3 >= :k_value_4',
    values: { ':k_value_4': { S: 'A' } },
  },
];

const noSortKeys: readonly {
  readonly title: string;
  readonly index: IndexDefinition;
  readonly parameters: Omit<KeyConditionExprParameters, 'pk'>;
}[] = [
  { title: 'no sk', index, parameters: {} },
  { title: 'sk: undefined', index, parameters: { sk: undefined } },
  {
    title: 'beginsWith: null',
    index,
    parameters: { sk: { beginsWith: null } },
  },
  { title: 'between: null', index, parameters: { sk: { between: null } } },
  { title: '<: null', index, parameters: { sk: { '<': null } } },
  { title: '<=: null', index, parameters: { sk: { '<=': null } } },
  { title: '>: null', index, parameters: { sk: { '>': null } } },
  { title: '>=: null', index, parameters: { sk: { '>=': null } } },
  {
    title: 'an index without a sort key',
    index: pkOnlyIndex,
    parameters: { sk: 'PROFILE' },
  },
];

describe('keyConditionExpr', () => {
  it('compiles each sort key condition after the partition key', () => {
    for (const { title, sk, expr, values } of sortKeys)
      expect(
        keyConditionExpr(index, { pk: 'USER#123', sk }).exprResult,
        title,
      ).toEqual({
        expr: `${pkExpr} AND ${expr}`,
        attrResult: {
          ExpressionAttributeNames: { '#k_attr_1': 'PK', '#k_attr_3': 'SK' },
          ExpressionAttributeValues: { ...pk, ...values },
        },
      });
  });

  it('compiles only the partition key when there is no sort key to compare', () => {
    for (const row of noSortKeys)
      expect(
        keyConditionExpr(row.index, { pk: 'USER#123', ...row.parameters }),
        row.title,
      ).toEqual({
        type: 'key-condition-operation',
        exprResult: {
          expr: pkExpr,
          attrResult: {
            ExpressionAttributeNames: { '#k_attr_1': 'PK' },
            ExpressionAttributeValues: pk,
          },
        },
      });
  });
});

describe('buildExpr', () => {
  const keyCondition = keyConditionExpr(index, { pk: 'USER#123' });
  const condition = exprCondition<TestEntity>(($) =>
    $.cond('status', '=', 'active'),
  );
  const conditionExpr = '#cf_attr_1 = :cf_value_2';
  const conditionNames = { '#cf_attr_1': 'status' };
  const conditionValues = { ':cf_value_2': { S: 'active' } };

  it('puts each part under its own expression and merges their attributes', () => {
    expect(buildExpr({ keyCondition }), 'key condition').toEqual({
      KeyConditionExpression: pkExpr,
      ExpressionAttributeNames: { '#k_attr_1': 'PK' },
      ExpressionAttributeValues: pk,
    });
    expect(
      buildExpr({ keyCondition, filter: condition }),
      'key condition and filter',
    ).toEqual({
      KeyConditionExpression: pkExpr,
      FilterExpression: conditionExpr,
      ExpressionAttributeNames: { '#k_attr_1': 'PK', ...conditionNames },
      ExpressionAttributeValues: { ...pk, ...conditionValues },
    });
    expect(buildExpr({ condition }), 'condition').toEqual({
      ConditionExpression: conditionExpr,
      ExpressionAttributeNames: conditionNames,
      ExpressionAttributeValues: conditionValues,
    });
    expect(buildExpr({ filter: condition }), 'filter').toEqual({
      FilterExpression: conditionExpr,
      ExpressionAttributeNames: conditionNames,
      ExpressionAttributeValues: conditionValues,
    });
  });

  it('leaves out attribute values when there are none', () => {
    const result = buildExpr({
      condition: exprCondition<TestEntity>(($) =>
        $.cond('age', '<', $.ref('score')),
      ),
    });
    expect(result.ExpressionAttributeNames).toBeDefined();
    expect(result).not.toHaveProperty('ExpressionAttributeValues');
  });
});
