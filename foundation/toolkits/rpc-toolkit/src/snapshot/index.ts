export { openUnion } from '@kestack/std-toolkit/eschema';
export { captureContract } from './capture.ts';
export { diffContract, renderContractChanges } from './diff.ts';
export {
  ContractSnapshot,
  parseContract,
  serializeContract,
} from './document.ts';
export type { ContractChange } from './diff.ts';
export type { RpcShape } from './document.ts';
