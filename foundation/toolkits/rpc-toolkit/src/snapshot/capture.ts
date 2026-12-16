import { Schema, SchemaAST } from 'effect';
import { RpcSchema, type Rpc, type RpcGroup } from 'effect/rpc';
import { describeWireType } from '@kestack/std-toolkit/eschema';
import type { ContractSnapshot, RpcShape } from './document.ts';

const side = (schema: Schema.Top): RpcShape['payload'] =>
  SchemaAST.isVoid(schema.ast) ||
  SchemaAST.isNever(schema.ast) ||
  SchemaAST.isUndefined(schema.ast)
    ? null
    : describeWireType(schema.ast);

const errorSide = (schemas: readonly Schema.Top[]): RpcShape['error'] => {
  const errors = schemas.filter(({ ast }) => !SchemaAST.isNever(ast));
  const [only] = errors;
  if (only === undefined) return null;
  return side(errors.length === 1 ? only : Schema.Union(errors));
};

const rpcShape = (rpc: Rpc.AnyWithProps): RpcShape => {
  const stream = RpcSchema.isStreamSchema(rpc.successSchema)
    ? rpc.successSchema
    : undefined;
  return {
    kind: stream === undefined ? 'unary' : 'stream',
    payload: side(rpc.payloadSchema),
    success: side(stream?.success ?? rpc.successSchema),
    error: errorSide([
      rpc.errorSchema,
      ...(stream === undefined ? [] : [stream.error]),
    ]),
  };
};

/**
 * Captures every call of a group as it is on the wire, sorted by tag, so two
 * captures of the same group are the same JSON.
 */
export const captureContract = (
  group: RpcGroup.RpcGroup<any>,
  generation = 1,
): ContractSnapshot => ({
  format: 1,
  generation,
  rpcs: Object.fromEntries(
    [...group.requests.entries()]
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([tag, rpc]) => [tag, rpcShape(rpc as Rpc.AnyWithProps)]),
  ),
});
