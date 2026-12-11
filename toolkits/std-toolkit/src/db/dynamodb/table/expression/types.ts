import type { Paths } from 'type-fest';
import type { MarshalledOutput } from '../shared/attribute-value/index.js';

export interface IndexDefinition {
  readonly pk: string;
  readonly sk: string;
  readonly kind?: 'gsi' | 'lsi';
}

export type DynamoAttrResult = {
  ExpressionAttributeNames: Record<string, string>;
  ExpressionAttributeValues: MarshalledOutput;
};

export type ExprResult = {
  expr: string;
  attrResult: DynamoAttrResult;
};

export type ValidPaths<T> = unknown extends T
  ? string
  : Paths<T, { bracketNotation: true }>;
