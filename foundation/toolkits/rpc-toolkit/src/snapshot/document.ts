import { Schema } from 'effect';
import { SnapshotTypeSchema } from '@kestack/std-toolkit/eschema';

const ShapeOrNothing = Schema.NullOr(SnapshotTypeSchema);

const RpcShape = Schema.Struct({
  kind: Schema.Literals(['unary', 'stream']),
  payload: ShapeOrNothing,
  success: ShapeOrNothing,
  error: ShapeOrNothing,
});

/** A contract snapshot: every call of an `RpcGroup` as it is on the wire. */
export const ContractSnapshot = Schema.Struct({
  format: Schema.Literal(1),
  generation: Schema.Int.check(Schema.isGreaterThanOrEqualTo(1)),
  rpcs: Schema.Record(Schema.String, RpcShape),
});
export type ContractSnapshot = typeof ContractSnapshot.Type;
export type RpcShape = typeof RpcShape.Type;

/** Reads a contract snapshot from its parsed JSON, or throws. */
export const parseContract = Schema.decodeUnknownSync(ContractSnapshot);

/** A contract snapshot as the text of its committed file. */
export const serializeContract = (snapshot: ContractSnapshot): string =>
  `${JSON.stringify(snapshot, null, 2)}\n`;
