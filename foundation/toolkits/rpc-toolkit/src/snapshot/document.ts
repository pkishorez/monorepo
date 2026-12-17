import { Schema } from 'effect';
import { SnapshotTypeSchema } from '@kestack/std-toolkit/eschema';

const ShapeOrNothing = Schema.NullOr(SnapshotTypeSchema);

const RpcShape = Schema.Struct({
  kind: Schema.Literals(['unary', 'stream']),
  payload: ShapeOrNothing,
  success: ShapeOrNothing,
  error: ShapeOrNothing,
});
export type RpcShape = typeof RpcShape.Type;

/** A contract snapshot: every call of an `RpcGroup`, by name, as it is on the wire. */
export const ContractSnapshot = Schema.Record(Schema.String, RpcShape);
export type ContractSnapshot = typeof ContractSnapshot.Type;
